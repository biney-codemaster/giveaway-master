const { PermissionFlagsBits } = require('discord.js');
const { getGuildConfig } = require('../database/store');

function hasGiveawayPermission(member) {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;

  const config = getGuildConfig(member.guild.id);
  return config.managerRoles.some((roleId) => member.roles.cache.has(roleId));
}

function denyReply(interaction) {
  return interaction.reply({
    content: "T'as pas les droits pour ça. Demande à un admin ou à quelqu'un avec le rôle gestionnaire.",
    ephemeral: true,
  });
}

module.exports = { hasGiveawayPermission, denyReply };
