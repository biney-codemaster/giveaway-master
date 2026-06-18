const {
  ContainerBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  SectionBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { getGuildConfig } = require('../database/store');
const { formatList } = require('./time');
const config = require('../config');

const V2_FLAGS = MessageFlags.IsComponentsV2;

function accentForGuild(guildId) {
  const guildConfig = getGuildConfig(guildId);
  return guildConfig.accentColor ?? config.defaultAccent;
}

function buildRequirementsText(giveaway) {
  const lines = [];

  if (giveaway.requiredRoles?.length) {
    lines.push(`Rôles requis : ${giveaway.requiredRoles.map((id) => `<@&${id}>`).join(', ')}`);
  }
  if (giveaway.blockedRoles?.length) {
    lines.push(`Rôles exclus : ${giveaway.blockedRoles.map((id) => `<@&${id}>`).join(', ')}`);
  }
  if (giveaway.bonusRoles?.length) {
    const bonus = giveaway.bonusRoles.map((b) => `<@&${b.roleId}> (+${b.entries})`).join(', ');
    lines.push(`Bonus d'entrées : ${bonus}`);
  }
  if (giveaway.minAccountAge > 0) {
    lines.push(`Compte Discord : min. ${giveaway.minAccountAge} jour(s)`);
  }
  if (giveaway.minMemberAge > 0) {
    lines.push(`Sur le serveur depuis : min. ${giveaway.minMemberAge} jour(s)`);
  }

  return lines.length ? lines.join('\n') : null;
}

function buildActiveGiveawayComponents(giveaway, client) {
  const accent = accentForGuild(giveaway.guildId);
  const host = `<@${giveaway.hostId}>`;
  const endTs = Math.floor(giveaway.endAt / 1000);
  const entryCount = giveaway.entries.length;
  const status = giveaway.paused ? '⏸️ En pause' : '🟢 En cours';
  const requirements = buildRequirementsText(giveaway);

  const container = new ContainerBuilder()
    .setAccentColor(accent)
    .addTextDisplayComponents(
      (t) => t.setContent(`## 🎁 ${giveaway.prize}`),
      (t) => t.setContent(
        giveaway.description
          ? giveaway.description
          : `Tentez votre chance, ${giveaway.winnerCount} gagnant(s) au tirage.`,
      ),
    )
    .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      (t) => t.setContent(
        `**Organisateur** · ${host}\n**Fin** · <t:${endTs}:R> · <t:${endTs}:f>\n**Statut** · ${status}`,
      ),
      (t) => t.setContent(`**Gagnants prévus** · ${giveaway.winnerCount}\n**Participants** · ${entryCount}`),
    );

  if (requirements) {
    container.addSeparatorComponents((s) => s.setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents((t) => t.setContent(requirements));
  }

  if (!giveaway.ended) {
    container.addActionRowComponents((row) =>
      row.setComponents(
        new ButtonBuilder()
          .setCustomId(`gw:join:${giveaway.id}`)
          .setLabel('Participer')
          .setStyle(ButtonStyle.Success)
          .setEmoji('🎟️')
          .setDisabled(!!giveaway.paused),
        new ButtonBuilder()
          .setCustomId(`gw:leave:${giveaway.id}`)
          .setLabel('Me retirer')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('↩️')
          .setDisabled(!!giveaway.paused),
        new ButtonBuilder()
          .setCustomId(`gw:entries:${giveaway.id}`)
          .setLabel('Mes entrées')
          .setStyle(ButtonStyle.Primary)
          .setEmoji('📊'),
      ),
    );
  }

  return { components: [container], flags: V2_FLAGS };
}

function buildEndedGiveawayComponents(giveaway) {
  const accent = 0xed4245;
  const endTs = Math.floor(giveaway.endAt / 1000);
  const winners =
    giveaway.winners?.length > 0
      ? giveaway.winners.map((id) => `<@${id}>`).join(', ')
      : 'Personne, pas assez de participants.';

  const container = new ContainerBuilder()
    .setAccentColor(accent)
    .addTextDisplayComponents(
      (t) => t.setContent(`## 🏁 Concours terminé`),
      (t) => t.setContent(`**Lot** · ${giveaway.prize}`),
    )
    .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      (t) => t.setContent(`**Gagnant(s)** · ${winners}`),
      (t) => t.setContent(`**Participants** · ${giveaway.entries.length} · Terminé <t:${endTs}:R>`),
    );

  return { components: [container], flags: V2_FLAGS };
}

function buildInfoPanel(title, lines, accent = config.defaultAccent) {
  const container = new ContainerBuilder()
    .setAccentColor(accent)
    .addTextDisplayComponents((t) => t.setContent(`## ${title}`));

  for (const line of lines) {
    container.addSeparatorComponents((s) => s.setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents((t) => t.setContent(line));
  }

  return { components: [container], flags: V2_FLAGS };
}

function buildListPanel(giveaways, guildId) {
  const accent = accentForGuild(guildId);

  if (!giveaways.length) {
    return buildInfoPanel('Concours du serveur', ['Aucun concours pour l\'instant.'], accent);
  }

  const active = giveaways.filter((g) => !g.ended);
  const ended = giveaways.filter((g) => g.ended);

  const lines = [];

  if (active.length) {
    lines.push('**En cours**');
    for (const g of active.slice(0, 10)) {
      const ts = Math.floor(g.endAt / 1000);
      const pause = g.paused ? ' (pause)' : '';
      lines.push(`• \`${g.id.slice(0, 8)}\` · **${g.prize}** · ${g.entries.length} inscrits · fin <t:${ts}:R>${pause}`);
    }
  }

  if (ended.length) {
    lines.push('', '**Terminés récemment**');
    for (const g of ended.slice(-5).reverse()) {
      lines.push(`• \`${g.id.slice(0, 8)}\` · **${g.prize}** · ${formatList(g.winners?.map((id) => `<@${id}>`) ?? [], 3)}`);
    }
  }

  return buildInfoPanel('Concours du serveur', lines, accent);
}

function buildConfigPanel(guildConfig, guild) {
  const accent = guildConfig.accentColor ?? config.defaultAccent;
  const managers =
    guildConfig.managerRoles.length > 0
      ? guildConfig.managerRoles.map((id) => `<@&${id}>`).join(', ')
      : 'Aucun (admins + Manage Server uniquement)';

  return buildInfoPanel(
    `Config · ${guild.name}`,
    [
      `**Salon des logs** · ${guildConfig.logChannelId ? `<#${guildConfig.logChannelId}>` : 'Pas configuré'}`,
      `**Rôles gestionnaires** · ${managers}`,
      `**Ping des gagnants** · ${guildConfig.pingWinners ? 'Oui' : 'Non'}`,
      `**MP aux gagnants** · ${guildConfig.dmWinners ? 'Oui par défaut' : 'Non par défaut'}`,
      `**Couleur des panneaux** · \`#${accent.toString(16).padStart(6, '0')}\``,
    ],
    accent,
  );
}

function buildHelpPanel() {
  const container = new ContainerBuilder()
    .setAccentColor(0x5865f2)
    .addTextDisplayComponents(
      (t) => t.setContent('## Giveaway Master'),
      (t) => t.setContent('Bot de concours avec panneaux V2. Tout passe par les slash commands.'),
    )
    .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
    .addSectionComponents(
      (section) =>
        section
          .addTextDisplayComponents(
            (t) => t.setContent('**`/concours creer`** : lance un tirage'),
            (t) => t.setContent('**`/concours terminer`** · **`/concours reroll`** · **`/concours annuler`**'),
          )
          .setButtonAccessory((btn) =>
            btn.setLabel('Guide Discord.js').setStyle(ButtonStyle.Link).setURL('https://discordjs.guide'),
          ),
    )
    .addSeparatorComponents((s) => s.setDivider(false).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      (t) => t.setContent('**`/concours liste`** : voir les tirages actifs'),
      (t) => t.setContent('**`/concours modifier`** : changer lot, durée ou nb de gagnants'),
      (t) => t.setContent('**`/concours pause`** · **`/concours reprendre`**'),
      (t) => t.setContent('**`/config`** : logs, rôles, couleur, pings'),
    );

  return { components: [container], flags: V2_FLAGS };
}

module.exports = {
  V2_FLAGS,
  buildActiveGiveawayComponents,
  buildEndedGiveawayComponents,
  buildInfoPanel,
  buildListPanel,
  buildConfigPanel,
  buildHelpPanel,
  buildRequirementsText,
};
