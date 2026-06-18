const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { hasGiveawayPermission, denyReply } = require('../../utils/permissions');
const { getGuildConfig, setGuildConfig } = require('../../database/store');
const { buildConfigPanel, buildInfoPanel } = require('../../utils/components');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Réglages du bot sur ce serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub.setName('voir').setDescription('Afficher la configuration actuelle'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('logs')
        .setDescription('Salon pour les logs des concours')
        .addChannelOption((o) => o.setName('salon').setDescription('Salon de logs').setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('role')
        .setDescription('Ajouter ou retirer un rôle gestionnaire')
        .addRoleOption((o) => o.setName('role').setDescription('Rôle à modifier').setRequired(true))
        .addBooleanOption((o) =>
          o.setName('retirer').setDescription('Retirer ce rôle au lieu de l\'ajouter'),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('couleur')
        .setDescription('Couleur des panneaux (hex)')
        .addStringOption((o) =>
          o.setName('hex').setDescription('Ex: #57F287 ou 57F287').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('ping')
        .setDescription('Ping les gagnants à la fin')
        .addBooleanOption((o) => o.setName('actif').setDescription('Activer ou désactiver').setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName('mp')
        .setDescription('MP par défaut aux gagnants pour les nouveaux concours')
        .addBooleanOption((o) => o.setName('actif').setDescription('Activer ou désactiver').setRequired(true)),
    ),

  async execute(interaction) {
    if (!hasGiveawayPermission(interaction.member)) {
      return denyReply(interaction);
    }

    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guildId;

    if (sub === 'voir') {
      const config = getGuildConfig(guildId);
      return interaction.reply(buildConfigPanel(config, interaction.guild));
    }

    switch (sub) {
      case 'logs': {
        const channel = interaction.options.getChannel('salon', true);
        setGuildConfig(guildId, { logChannelId: channel.id });
        return interaction.reply({
          ...buildInfoPanel('Logs configurés', [`Les événements iront dans <#${channel.id}>.`]),
          ephemeral: true,
        });
      }
      case 'role': {
        const role = interaction.options.getRole('role', true);
        const remove = interaction.options.getBoolean('retirer') ?? false;
        const config = getGuildConfig(guildId);
        let roles = [...config.managerRoles];

        if (remove) {
          roles = roles.filter((id) => id !== role.id);
        } else if (!roles.includes(role.id)) {
          roles.push(role.id);
        }

        setGuildConfig(guildId, { managerRoles: roles });
        return interaction.reply({
          content: remove
            ? `${role} retiré des gestionnaires.`
            : `${role} ajouté comme gestionnaire de concours.`,
          ephemeral: true,
        });
      }
      case 'couleur': {
        const hex = interaction.options.getString('hex', true).replace('#', '');
        const parsed = parseInt(hex, 16);
        if (Number.isNaN(parsed) || hex.length < 6) {
          return interaction.reply({ content: 'Couleur hex invalide.', ephemeral: true });
        }
        setGuildConfig(guildId, { accentColor: parsed });
        return interaction.reply({
          ...buildInfoPanel('Couleur mise à jour', [`Nouvelle couleur : \`#${hex.toUpperCase()}\``], parsed),
          ephemeral: true,
        });
      }
      case 'ping': {
        const active = interaction.options.getBoolean('actif', true);
        setGuildConfig(guildId, { pingWinners: active });
        return interaction.reply({
          content: active ? 'Les gagnants seront ping.' : 'Plus de ping à la fin des concours.',
          ephemeral: true,
        });
      }
      case 'mp': {
        const active = interaction.options.getBoolean('actif', true);
        setGuildConfig(guildId, { dmWinners: active });
        return interaction.reply({
          content: active
            ? 'Les nouveaux concours enverront un MP aux gagnants (sauf si désactivé à la création).'
            : 'MP désactivés par défaut.',
          ephemeral: true,
        });
      }
      default:
        return interaction.reply({ content: 'Sous-commande inconnue.', ephemeral: true });
    }
  },
};
