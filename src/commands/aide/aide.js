const { SlashCommandBuilder } = require('discord.js');
const { buildHelpPanel } = require('../../utils/components');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('aide')
    .setDescription('Aide rapide sur Giveaway Master'),

  async execute(interaction) {
    return interaction.reply(buildHelpPanel());
  },
};
