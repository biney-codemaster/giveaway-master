const { Events, ActivityType } = require('discord.js');

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log(`Giveaway Master connecté : ${client.user.tag}`);
    client.user.setActivity('les concours', { type: ActivityType.Watching });
  },
};
