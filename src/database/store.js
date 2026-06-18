const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '../../data');
const GUILDS_FILE = path.join(DATA_DIR, 'guilds.json');
const GIVEAWAYS_FILE = path.join(DATA_DIR, 'giveaways.json');

function ensureFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const file of [GUILDS_FILE, GIVEAWAYS_FILE]) {
    if (!fs.existsSync(file)) fs.writeFileSync(file, '{}', 'utf8');
  }
}

function readJson(file) {
  ensureFiles();
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
  ensureFiles();
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function getGuildConfig(guildId) {
  const all = readJson(GUILDS_FILE);
  return all[guildId] ?? {
    logChannelId: null,
    managerRoles: [],
    accentColor: null,
    pingWinners: true,
    dmWinners: false,
  };
}

function setGuildConfig(guildId, patch) {
  const all = readJson(GUILDS_FILE);
  all[guildId] = { ...getGuildConfig(guildId), ...patch };
  writeJson(GUILDS_FILE, all);
  return all[guildId];
}

function getGiveaway(id) {
  return readJson(GIVEAWAYS_FILE)[id] ?? null;
}

function getAllGiveaways() {
  return readJson(GIVEAWAYS_FILE);
}

function getGuildGiveaways(guildId, { activeOnly = false } = {}) {
  const all = getAllGiveaways();
  return Object.values(all).filter((g) => {
    if (g.guildId !== guildId) return false;
    if (activeOnly) return !g.ended && !g.paused;
    return true;
  });
}

function saveGiveaway(giveaway) {
  const all = getAllGiveaways();
  all[giveaway.id] = giveaway;
  writeJson(GIVEAWAYS_FILE, all);
  return giveaway;
}

function deleteGiveaway(id) {
  const all = getAllGiveaways();
  delete all[id];
  writeJson(GIVEAWAYS_FILE, all);
}

function getActiveGiveaways() {
  return Object.values(getAllGiveaways()).filter((g) => !g.ended);
}

module.exports = {
  getGuildConfig,
  setGuildConfig,
  getGiveaway,
  getAllGiveaways,
  getGuildGiveaways,
  saveGiveaway,
  deleteGiveaway,
  getActiveGiveaways,
};
