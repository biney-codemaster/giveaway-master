const { randomInt } = require('node:crypto');
const {
  getGiveaway,
  saveGiveaway,
  getGuildConfig,
  getActiveGiveaways,
} = require('../database/store');
const {
  buildActiveGiveawayComponents,
  buildEndedGiveawayComponents,
  buildInfoPanel,
} = require('./components');

function countUserEntries(giveaway, userId) {
  const base = giveaway.entries.includes(userId) ? 1 : 0;
  const bonus = giveaway.bonusEntries?.[userId] ?? 0;
  return base + bonus;
}

function computeBonusEntries(member, giveaway) {
  if (!member || !giveaway.bonusRoles?.length) return 0;
  let extra = 0;
  for (const rule of giveaway.bonusRoles) {
    if (member.roles.cache.has(rule.roleId)) {
      extra += rule.entries;
    }
  }
  return extra;
}

function checkEligibility(member, giveaway) {
  if (!member) return "Impossible de vérifier ton profil.";
  if (giveaway.ended) return 'Le concours est déjà fini.';
  if (giveaway.paused) return 'Le tirage est en pause pour le moment.';
  if (giveaway.hostId === member.id) return "L'organisateur ne peut pas participer à son propre concours.";

  if (giveaway.requiredRoles?.length) {
    const hasRole = giveaway.requiredRoles.some((id) => member.roles.cache.has(id));
    if (!hasRole) return `Il te faut un de ces rôles : ${giveaway.requiredRoles.map((id) => `<@&${id}>`).join(', ')}`;
  }

  if (giveaway.blockedRoles?.length) {
    const blocked = giveaway.blockedRoles.some((id) => member.roles.cache.has(id));
    if (blocked) return 'Ton rôle te bloque pour ce concours.';
  }

  if (giveaway.minAccountAge > 0) {
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
    if (ageDays < giveaway.minAccountAge) {
      return `Compte trop récent, minimum ${giveaway.minAccountAge} jour(s).`;
    }
  }

  if (giveaway.minMemberAge > 0 && member.joinedTimestamp) {
    const memberDays = (Date.now() - member.joinedTimestamp) / 86_400_000;
    if (memberDays < giveaway.minMemberAge) {
      return `Tu dois être sur le serveur depuis au moins ${giveaway.minMemberAge} jour(s).`;
    }
  }

  return null;
}

function pickWinners(giveaway, count = giveaway.winnerCount) {
  if (!giveaway.entries.length) return [];

  const pool = [];
  for (const userId of giveaway.entries) {
    const tickets = Math.max(1, countUserEntries(giveaway, userId));
    for (let i = 0; i < tickets; i++) pool.push(userId);
  }

  const winners = [];
  const poolCopy = [...pool];

  while (winners.length < count && poolCopy.length > 0) {
    const index = randomInt(poolCopy.length);
    const picked = poolCopy[index];
    if (!winners.includes(picked)) winners.push(picked);
    poolCopy.splice(index, 1);
    for (let i = poolCopy.length - 1; i >= 0; i--) {
      if (poolCopy[i] === picked) poolCopy.splice(i, 1);
    }
  }

  return winners;
}

async function refreshGiveawayMessage(client, giveaway) {
  const channel = await client.channels.fetch(giveaway.channelId).catch(() => null);
  if (!channel?.isTextBased()) return;

  const message = await channel.messages.fetch(giveaway.messageId).catch(() => null);
  if (!message) return;

  const payload = giveaway.ended
    ? buildEndedGiveawayComponents(giveaway)
    : buildActiveGiveawayComponents(giveaway, client);

  await message.edit(payload);
}

async function endGiveaway(client, giveawayId, { reroll = false, endedBy = null } = {}) {
  const giveaway = getGiveaway(giveawayId);
  if (!giveaway || giveaway.ended) return null;

  const winners = pickWinners(giveaway);
  giveaway.ended = true;
  giveaway.winners = winners;
  giveaway.endedAt = Date.now();
  if (endedBy) giveaway.endedBy = endedBy;
  saveGiveaway(giveaway);

  await refreshGiveawayMessage(client, giveaway);

  const guildConfig = getGuildConfig(giveaway.guildId);
  const channel = await client.channels.fetch(giveaway.channelId).catch(() => null);

  if (channel?.isTextBased()) {
    const winnerMentions = winners.map((id) => `<@${id}>`).join(', ') || 'aucun';
    const ping = guildConfig.pingWinners && winners.length ? winnerMentions : null;

    const result = buildInfoPanel(
      reroll ? '🔄 Nouveau tirage' : '🎉 Tirage terminé',
      [
        `**Lot** · ${giveaway.prize}`,
        `**Gagnant(s)** · ${winnerMentions}`,
        `**Participants** · ${giveaway.entries.length}`,
      ],
      0xfee75c,
    );

    await channel.send({
      ...result,
      content: ping,
      allowedMentions: guildConfig.pingWinners ? { users: winners } : { parse: [] },
    });
  }

  if (giveaway.dmWinners && winners.length) {
    for (const userId of winners) {
      const user = await client.users.fetch(userId).catch(() => null);
      if (!user) continue;
      await user
        .send({
          ...buildInfoPanel('Tu as gagné !', [
            `Félicitations, tu remportes **${giveaway.prize}** sur **${channel?.guild?.name ?? 'un serveur'}**.`,
            'Contacte le staff pour récupérer ton lot.',
          ]),
        })
        .catch(() => null);
    }
  }

  if (guildConfig.logChannelId) {
    const logChannel = await client.channels.fetch(guildConfig.logChannelId).catch(() => null);
    if (logChannel?.isTextBased()) {
      await logChannel.send(
        buildInfoPanel('Log concours', [
          `**Action** · ${reroll ? 'Reroll' : 'Terminé'}`,
          `**Lot** · ${giveaway.prize}`,
          `**ID** · \`${giveaway.id}\``,
          `**Gagnants** · ${winners.map((id) => `<@${id}>`).join(', ') || 'aucun'}`,
        ]),
      );
    }
  }

  return giveaway;
}

async function scheduleChecker(client) {
  const now = Date.now();
  const active = getActiveGiveaways();

  for (const giveaway of active) {
    if (giveaway.paused) continue;
    if (giveaway.endAt <= now) {
      await endGiveaway(client, giveaway.id).catch(console.error);
    }
  }
}

function generateId() {
  return `${Date.now().toString(36)}${randomInt(0xffff).toString(36)}`;
}

module.exports = {
  countUserEntries,
  computeBonusEntries,
  checkEligibility,
  pickWinners,
  refreshGiveawayMessage,
  endGiveaway,
  scheduleChecker,
  generateId,
};
