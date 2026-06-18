const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
} = require('discord.js');
const { parseDuration, formatDuration } = require('../../utils/time');
const { hasGiveawayPermission, denyReply } = require('../../utils/permissions');
const { getGuildConfig } = require('../../database/store');
const { generateId, refreshGiveawayMessage } = require('../../utils/giveawayManager');
const { saveGiveaway } = require('../../database/store');
const { buildActiveGiveawayComponents, buildInfoPanel } = require('../../utils/components');

function parseBonusRoles(input) {
  if (!input) return [];
  return input
    .split(',')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [roleId, entries] = chunk.split(':');
      const count = parseInt(entries, 10);
      if (!roleId || Number.isNaN(count) || count < 1) return null;
      return { roleId: roleId.replace(/[<@&>]/g, ''), entries: count };
    })
    .filter(Boolean);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('concours')
    .setDescription('Gérer les concours du serveur')
    .addSubcommand((sub) =>
      sub
        .setName('creer')
        .setDescription('Lancer un nouveau concours')
        .addStringOption((o) => o.setName('lot').setDescription('Ce qu\'on gagne').setRequired(true))
        .addStringOption((o) =>
          o.setName('duree').setDescription('Ex: 1h, 30m, 2j, 1 semaine').setRequired(true),
        )
        .addIntegerOption((o) =>
          o.setName('gagnants').setDescription('Nombre de gagnants').setMinValue(1).setMaxValue(20).setRequired(true),
        )
        .addChannelOption((o) =>
          o
            .setName('salon')
            .setDescription('Où poster le concours (défaut: ici)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
        )
        .addStringOption((o) => o.setName('description').setDescription('Petit texte sous le titre'))
        .addRoleOption((o) => o.setName('role_requis').setDescription('Rôle obligatoire pour participer'))
        .addRoleOption((o) => o.setName('role_interdit').setDescription('Rôle qui ne peut pas participer'))
        .addStringOption((o) =>
          o
            .setName('bonus_roles')
            .setDescription('Format: roleId:entrées, roleId:entrées (ex: 123:2,456:3)'),
        )
        .addIntegerOption((o) =>
          o.setName('age_compte').setDescription('Âge min. du compte Discord (jours)').setMinValue(0).setMaxValue(365),
        )
        .addIntegerOption((o) =>
          o.setName('anciennete').setDescription('Jours min. sur le serveur').setMinValue(0).setMaxValue(365),
        )
        .addBooleanOption((o) => o.setName('mp_gagnants').setDescription('Envoyer un MP aux gagnants')),
    )
    .addSubcommand((sub) =>
      sub
        .setName('terminer')
        .setDescription('Clôturer un concours avant la fin')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('reroll')
        .setDescription('Retirer au sort de nouveaux gagnants')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) =>
          o.setName('gagnants').setDescription('Combien de nouveaux gagnants').setMinValue(1).setMaxValue(20),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('annuler')
        .setDescription('Supprimer un concours en cours')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((sub) =>
      sub.setName('liste').setDescription('Voir les concours actifs et récents'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('modifier')
        .setDescription('Modifier un concours en cours')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true))
        .addStringOption((o) => o.setName('lot').setDescription('Nouveau lot'))
        .addStringOption((o) => o.setName('duree').setDescription('Prolonger (ex: 30m, 2h)'))
        .addIntegerOption((o) =>
          o.setName('gagnants').setDescription('Nouveau nombre de gagnants').setMinValue(1).setMaxValue(20),
        )
        .addStringOption((o) => o.setName('description').setDescription('Nouvelle description')),
    )
    .addSubcommand((sub) =>
      sub
        .setName('pause')
        .setDescription('Mettre un concours en pause')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('reprendre')
        .setDescription('Relancer un concours en pause')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('participants')
        .setDescription('Lister les participants d\'un concours')
        .addStringOption((o) => o.setName('id').setDescription('ID du concours').setRequired(true).setAutocomplete(true)),
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();
    const { getGuildGiveaways } = require('../../database/store');
    const giveaways = getGuildGiveaways(interaction.guildId);

    const choices = giveaways
      .filter((g) => !focused || g.prize.toLowerCase().includes(focused) || g.id.includes(focused))
      .slice(0, 25)
      .map((g) => ({
        name: `${g.ended ? '🏁' : g.paused ? '⏸️' : '🟢'} ${g.prize.slice(0, 60)} (${g.id.slice(0, 8)})`,
        value: g.id,
      }));

    await interaction.respond(choices);
  },

  async execute(interaction, client) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'liste') {
      const { getGuildGiveaways } = require('../../database/store');
      const { buildListPanel } = require('../../utils/components');
      const giveaways = getGuildGiveaways(interaction.guildId);
      return interaction.reply(buildListPanel(giveaways, interaction.guildId));
    }

    if (!hasGiveawayPermission(interaction.member) && sub !== 'liste') {
      return denyReply(interaction);
    }

    switch (sub) {
      case 'creer':
        return handleCreate(interaction, client);
      case 'terminer':
        return handleEnd(interaction, client);
      case 'reroll':
        return handleReroll(interaction, client);
      case 'annuler':
        return handleCancel(interaction, client);
      case 'modifier':
        return handleEdit(interaction, client);
      case 'pause':
        return handlePause(interaction, client);
      case 'reprendre':
        return handleResume(interaction, client);
      case 'participants':
        return handleParticipants(interaction);
      default:
        return interaction.reply({ content: 'Sous-commande inconnue.', ephemeral: true });
    }
  },
};

async function handleCreate(interaction, client) {
  const prize = interaction.options.getString('lot', true);
  const durationInput = interaction.options.getString('duree', true);
  const winnerCount = interaction.options.getInteger('gagnants', true);
  const channel = interaction.options.getChannel('salon') ?? interaction.channel;
  const guildConfig = getGuildConfig(interaction.guildId);

  const durationMs = parseDuration(durationInput);
  if (!durationMs || durationMs < 30_000) {
    return interaction.reply({
      content: 'Durée pas valide. Essaie `30m`, `2h`, `1j` ou `1 semaine`. Minimum 30 secondes.',
      ephemeral: true,
    });
  }

  if (!channel.permissionsFor(interaction.guild.members.me)?.has(PermissionFlagsBits.SendMessages)) {
    return interaction.reply({ content: "Je peux pas envoyer de messages dans ce salon.", ephemeral: true });
  }

  const giveaway = {
    id: generateId(),
    guildId: interaction.guildId,
    channelId: channel.id,
    messageId: null,
    prize,
    description: interaction.options.getString('description') ?? null,
    hostId: interaction.user.id,
    createdAt: Date.now(),
    endAt: Date.now() + durationMs,
    winnerCount,
    entries: [],
    bonusEntries: {},
    requiredRoles: interaction.options.getRole('role_requis') ? [interaction.options.getRole('role_requis').id] : [],
    blockedRoles: interaction.options.getRole('role_interdit') ? [interaction.options.getRole('role_interdit').id] : [],
    bonusRoles: parseBonusRoles(interaction.options.getString('bonus_roles')),
    minAccountAge: interaction.options.getInteger('age_compte') ?? 0,
    minMemberAge: interaction.options.getInteger('anciennete') ?? 0,
    ended: false,
    paused: false,
    winners: [],
    dmWinners: interaction.options.getBoolean('mp_gagnants') ?? guildConfig.dmWinners,
  };

  const payload = buildActiveGiveawayComponents(giveaway, client);
  const message = await channel.send(payload);
  giveaway.messageId = message.id;
  saveGiveaway(giveaway);

  return interaction.reply({
    ...buildInfoPanel('Concours publié', [
      `**Lot** · ${prize}`,
      `**Salon** · <#${channel.id}>`,
      `**Durée** · ${formatDuration(durationMs)}`,
      `**ID** · \`${giveaway.id}\``,
      'Les membres peuvent cliquer sur **Participer** sur le panneau.',
    ]),
    ephemeral: true,
  });
}

async function handleEnd(interaction, client) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway } = require('../../database/store');
  const { endGiveaway } = require('../../utils/giveawayManager');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable sur ce serveur.', ephemeral: true });
  }
  if (giveaway.ended) {
    return interaction.reply({ content: 'Il est déjà terminé.', ephemeral: true });
  }

  await interaction.deferReply({ ephemeral: true });
  await endGiveaway(client, id, { endedBy: interaction.user.id });

  return interaction.editReply(
    buildInfoPanel('C\'est clos', [
      `**Lot** · ${giveaway.prize}`,
      'Le tirage vient d\'être fait. Regarde le salon du concours.',
    ]),
  );
}

async function handleReroll(interaction, client) {
  const id = interaction.options.getString('id', true);
  const count = interaction.options.getInteger('gagnants');
  const { getGiveaway, saveGiveaway } = require('../../database/store');
  const { pickWinners } = require('../../utils/giveawayManager');
  const { getGuildConfig } = require('../../database/store');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }
  if (!giveaway.ended) {
    return interaction.reply({ content: 'Termine d\'abord le concours avant un reroll.', ephemeral: true });
  }

  const newWinners = pickWinners(giveaway, count ?? giveaway.winnerCount);
  giveaway.winners = newWinners;
  saveGiveaway(giveaway);

  const channel = await client.channels.fetch(giveaway.channelId).catch(() => null);
  const guildConfig = getGuildConfig(giveaway.guildId);

  if (channel?.isTextBased()) {
    const mentions = newWinners.map((uid) => `<@${uid}>`).join(', ') || 'aucun';
    await channel.send({
      ...buildInfoPanel('🔄 Reroll', [
        `**Lot** · ${giveaway.prize}`,
        `**Nouveaux gagnants** · ${mentions}`,
      ]),
      content: guildConfig.pingWinners && newWinners.length ? mentions : null,
      allowedMentions: guildConfig.pingWinners ? { users: newWinners } : { parse: [] },
    });
  }

  return interaction.reply({
    ...buildInfoPanel('Reroll fait', [`**Gagnants** · ${newWinners.map((uid) => `<@${uid}>`).join(', ') || 'aucun'}`]),
    ephemeral: true,
  });
}

async function handleCancel(interaction, client) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway, deleteGiveaway } = require('../../database/store');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }

  const channel = await client.channels.fetch(giveaway.channelId).catch(() => null);
  if (channel?.isTextBased()) {
    const msg = await channel.messages.fetch(giveaway.messageId).catch(() => null);
    if (msg) {
      await msg.edit(
        buildInfoPanel('Concours annulé', [
          `**Lot** · ${giveaway.prize}`,
          `Annulé par <@${interaction.user.id}>`,
        ], 0x95a5a6),
      );
    }
  }

  deleteGiveaway(id);
  return interaction.reply({ content: 'Concours supprimé.', ephemeral: true });
}

async function handleEdit(interaction, client) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway } = require('../../database/store');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }
  if (giveaway.ended) {
    return interaction.reply({ content: 'On modifie plus un concours terminé.', ephemeral: true });
  }

  const prize = interaction.options.getString('lot');
  const durationInput = interaction.options.getString('duree');
  const winnerCount = interaction.options.getInteger('gagnants');
  const description = interaction.options.getString('description');

  if (!prize && !durationInput && !winnerCount && description === null) {
    return interaction.reply({ content: 'Donne au moins un champ à modifier.', ephemeral: true });
  }

  if (prize) giveaway.prize = prize;
  if (description !== null) giveaway.description = description || null;
  if (winnerCount) giveaway.winnerCount = winnerCount;

  if (durationInput) {
    const extra = parseDuration(durationInput);
    if (!extra) {
      return interaction.reply({ content: 'Durée invalide pour la prolongation.', ephemeral: true });
    }
    giveaway.endAt += extra;
  }

  saveGiveaway(giveaway);
  await refreshGiveawayMessage(client, giveaway);

  return interaction.reply({
    ...buildInfoPanel('Concours mis à jour', [
      `**Lot** · ${giveaway.prize}`,
      `**Gagnants** · ${giveaway.winnerCount}`,
      `**Fin** · <t:${Math.floor(giveaway.endAt / 1000)}:R>`,
    ]),
    ephemeral: true,
  });
}

async function handlePause(interaction, client) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway } = require('../../database/store');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }
  if (giveaway.ended) return interaction.reply({ content: 'Déjà fini.', ephemeral: true });
  if (giveaway.paused) return interaction.reply({ content: 'Il est déjà en pause.', ephemeral: true });

  giveaway.paused = true;
  giveaway.pausedRemaining = giveaway.endAt - Date.now();
  saveGiveaway(giveaway);
  await refreshGiveawayMessage(client, giveaway);

  return interaction.reply({ content: 'Concours mis en pause.', ephemeral: true });
}

async function handleResume(interaction, client) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway } = require('../../database/store');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }
  if (!giveaway.paused) return interaction.reply({ content: 'Il n\'est pas en pause.', ephemeral: true });

  giveaway.paused = false;
  giveaway.endAt = Date.now() + (giveaway.pausedRemaining ?? 0);
  delete giveaway.pausedRemaining;
  saveGiveaway(giveaway);
  await refreshGiveawayMessage(client, giveaway);

  return interaction.reply({ content: 'Concours relancé.', ephemeral: true });
}

async function handleParticipants(interaction) {
  const id = interaction.options.getString('id', true);
  const { getGiveaway } = require('../../database/store');
  const { countUserEntries } = require('../../utils/giveawayManager');
  const giveaway = getGiveaway(id);

  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    return interaction.reply({ content: 'Concours introuvable.', ephemeral: true });
  }

  if (!giveaway.entries.length) {
    return interaction.reply({
      ...buildInfoPanel('Participants', [`**${giveaway.prize}** : personne pour l'instant.`]),
      ephemeral: true,
    });
  }

  const lines = giveaway.entries.slice(0, 25).map((uid, i) => {
    const entries = countUserEntries(giveaway, uid);
    return `${i + 1}. <@${uid}> · ${entries} entrée(s)`;
  });

  if (giveaway.entries.length > 25) {
    lines.push(`… et ${giveaway.entries.length - 25} autres`);
  }

  return interaction.reply({
    ...buildInfoPanel(`Participants · ${giveaway.prize}`, lines),
    ephemeral: true,
  });
}
