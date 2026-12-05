/*CMD
  command: /fcList
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

if (!Bot.getProperty("default_force_seeded_v1")) {
  var fcSeed = Bot.getProperty("forceChannels", []);
  if (!Array.isArray(fcSeed)) fcSeed = [];
  var seedMap = {};
  for (var si = 0; si < fcSeed.length; si++) {
    if (fcSeed[si] && fcSeed[si].id) {
      seedMap[fcSeed[si].id.toString().toLowerCase()] = true;
    }
  }
  var defaultForces = [
    { id: "@BotXHere", name: "@BotXHere", type: "public", link: "https://t.me/BotXHere" },
    { id: "@TOXIC_ADMINN", name: "@TOXIC_ADMINN", type: "public", link: "https://t.me/TOXIC_ADMINN" }
  ];
  var seedChanged = false;
  for (var df = 0; df < defaultForces.length; df++) {
    if (!seedMap[defaultForces[df].id.toLowerCase()]) {
      fcSeed.push({
        id: defaultForces[df].id,
        name: defaultForces[df].name,
        type: defaultForces[df].type,
        link: defaultForces[df].link,
        addedAt: Date.now(),
        addedTime: new Date().toISOString(),
        expiryTime: 0,
        configuredMinutes: 0,
        expired: false,
        enabled: true
      });
      seedChanged = true;
    }
  }
  if (seedChanged) {
    Bot.setProperty("forceChannels", fcSeed, "json");
  }
  Bot.setProperty("default_force_seeded_v1", true, "boolean");
}

var rawChannels = Bot.getProperty("forceChannels", []);
if (!Array.isArray(rawChannels)) rawChannels = [];
var forceChannels = [];
for (var k = 0; k < rawChannels.length; k++) {
  var c = rawChannels[k];
  if (c && c.id && c.id.indexOf("/fc") === -1 && (!c.link || c.link.indexOf("/fc") === -1)) {
    forceChannels.push(c);
  }
}
if (forceChannels.length !== rawChannels.length) {
  Bot.setProperty("forceChannels", forceChannels, "json");
}

var fcReplyKeyboard = [
  [
    { text: "➕ Add Channel", style: "success" },
    { text: "📋 List Channels", style: "primary" }
  ],
  [
    { text: "🗑 Remove Channel", style: "danger" },
    { text: "🔁 Enable/Disable Channel", style: "primary" }
  ],
  [
    { text: "🔙 Back", style: "primary" }
  ]
];

if (forceChannels.length === 0) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "📋 <b>FORCE CHANNELS</b>\n\n<i>No force join channels configured yet.</i>",
    parse_mode: "HTML",
    reply_markup: { keyboard: fcReplyKeyboard, resize_keyboard: true }
  });
  return;
}

var txt = "📋 <b>FORCE CHANNELS</b>\n\n";
for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  var isEnabled = (ch.enabled !== false);
  var statusEmoji = isEnabled ? "✅" : "🚫";
  var typeLabel = (ch.type === "request") ? "Join Request" : (ch.type === "private" ? "Private" : "Public");
  var chTitle = ch.name || ch.id;
  var chLink = ch.link || ((ch.id && ch.id.toString().indexOf("@") === 0) ? ("https://t.me/" + ch.id.toString().replace("@", "")) : "N/A");

  txt += statusEmoji + " <b>" + escapeHtml(chTitle) + "</b>\n";
  txt += "Type: " + typeLabel + "\n";
  txt += "ID: <code>" + escapeHtml(ch.id) + "</code>\n";
  txt += "Link: " + escapeHtml(chLink) + "\n\n";
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: txt.trim(),
  parse_mode: "HTML",
  reply_markup: { keyboard: fcReplyKeyboard, resize_keyboard: true }
});
