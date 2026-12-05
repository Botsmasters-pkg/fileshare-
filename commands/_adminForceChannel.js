/*CMD
  command: /adminForceChannel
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

// Clear any dangling Force Channel admin states
Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_remove_idx_" + user.telegramid, "", "string");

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

var enabledCount = 0;
var disabledCount = 0;
for (var i = 0; i < forceChannels.length; i++) {
  if (forceChannels[i].enabled === false) {
    disabledCount++;
  } else {
    enabledCount++;
  }
}

// ReplyKeyboardMarkup with native Telegram button styles (primary, success, danger)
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

var msg = "📢 <b>FORCE CHANNELS</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• ✅ Enabled: <b>" + enabledCount + "</b>\n" +
  "• 🚫 Disabled: <b>" + disabledCount + "</b>\n" +
  "• 📋 Total: <b>" + forceChannels.length + "</b>\n\n" +
  "Select an action from the menu below:";

if (request && request.data && request.message) {
  try {
    Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { keyboard: fcReplyKeyboard, resize_keyboard: true }
});
