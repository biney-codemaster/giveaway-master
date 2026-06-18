const { getGiveaway, saveGiveaway } = require('../database/store');
const {
  checkEligibility,
  computeBonusEntries,
  countUserEntries,
  refreshGiveawayMessage,
} = require('../utils/giveawayManager');
const { buildInfoPanel } = require('../utils/components');

async function handleButton(interaction, client) {
  const [prefix, action, giveawayId] = interaction.customId.split(':');
  if (prefix !== 'gw') return false;

  const giveaway = getGiveaway(giveawayId);
  if (!giveaway || giveaway.guildId !== interaction.guildId) {
    await interaction.reply({ content: 'Ce concours n\'existe plus.', ephemeral: true });
    return true;
  }

  const member = interaction.member;

  if (action === 'entries') {
    const entries = countUserEntries(giveaway, interaction.user.id);
    const inList = giveaway.entries.includes(interaction.user.id);

    return interaction.reply({
      ...buildInfoPanel('Tes entrées', [
        `**Concours** · ${giveaway.prize}`,
        inList
          ? `Tu as **${entries}** entrée(s) au tirage.`
          : 'Tu n\'es pas inscrit pour l\'instant.',
      ]),
      ephemeral: true,
    });
  }

  if (action === 'join') {
    const reason = checkEligibility(member, giveaway);
    if (reason) {
      return interaction.reply({ content: reason, ephemeral: true });
    }

    if (giveaway.entries.includes(interaction.user.id)) {
      return interaction.reply({ content: 'T\'es déjà dedans, pas besoin de recliquer.', ephemeral: true });
    }

    giveaway.entries.push(interaction.user.id);
    const bonus = computeBonusEntries(member, giveaway);
    if (bonus > 0) giveaway.bonusEntries[interaction.user.id] = bonus;

    saveGiveaway(giveaway);
    await refreshGiveawayMessage(client, giveaway);

    const total = countUserEntries(giveaway, interaction.user.id);
    return interaction.reply({
      content: bonus > 0
        ? `C'est noté, **${total}** entrées grâce à tes rôles bonus.`
        : 'Bonne chance, t\'es inscrit.',
      ephemeral: true,
    });
  }

  if (action === 'leave') {
    if (!giveaway.entries.includes(interaction.user.id)) {
      return interaction.reply({ content: 'T\'étais pas inscrit de toute façon.', ephemeral: true });
    }

    giveaway.entries = giveaway.entries.filter((id) => id !== interaction.user.id);
    delete giveaway.bonusEntries[interaction.user.id];
    saveGiveaway(giveaway);
    await refreshGiveawayMessage(client, giveaway);

    return interaction.reply({ content: 'Tu as été retiré du tirage.', ephemeral: true });
  }

  return false;
}

module.exports = { handleButton };
