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

// Clear any dangling admin text state
Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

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

var activeCount = 0;
var disabledCount = 0;
var expiredCount = 0;
var now = Date.now();

for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  if (ch.enabled === false) {
    disabledCount++;
  } else if (!ch.expired && (ch.expiryTime === 0 || now < ch.expiryTime)) {
    activeCount++;
  } else {
    expiredCount++;
  }
}

// Primary Keyboard with style: "primary"
var fcPrimaryKeyboard = [
  [
    { text: "➕ Add Channel", style: "primary" },
    { text: "➕ Add Multiple Channels", style: "primary" }
  ],
  [
    { text: "📄 View Channel List", style: "primary" },
    { text: "❌ Remove Channel", style: "primary" }
  ],
  [
    { text: "⬅️ Back to Admin Panel", style: "primary" }
  ]
];

var msg = "🔧 <b>Force Join Channel Management</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Manage mandatory subscription channels (Public, Private, Join Request).\n\n" +
  "📊 <b>Overview:</b>\n" +
  "• Enabled &amp; Active: <b>" + activeCount + "</b>\n" +
  "• Disabled Channels: <b>" + disabledCount + "</b>\n" +
  "• Expired Channels: <b>" + expiredCount + "</b>\n" +
  "• Total Channels: <b>" + forceChannels.length + "</b>\n\n" +
  "<i>Note: Use View Channel List to Enable/Disable or Remove individual channels. Disabled channels are never checked.</i>";

if (request.data) {
  try {
    Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
  text: msg,
  parse_mode: "HTML",
  reply_markup: { keyboard: fcPrimaryKeyboard, resize_keyboard: true }
});
