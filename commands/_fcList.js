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

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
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
var now = Date.now();

// Clean up any corrupted legacy entries
var forceChannels = [];
for (var k = 0; k < rawChannels.length; k++) {
  var c = rawChannels[k];
  if (c && c.id && c.id.indexOf("/fc") === -1 && c.name !== "/fcStepName" && c.id !== "/fcStepId" && (!c.link || c.link.indexOf("/fc") === -1)) {
    forceChannels.push(c);
  }
}
if (forceChannels.length !== rawChannels.length) {
  Bot.setProperty("forceChannels", forceChannels, "json");
}

if (!forceChannels || forceChannels.length === 0) {
  var emptyMsg = "📄 <b>Force Join Channel List</b>\n<code>———————————————————————</code>\n\n<i>No force join channels configured yet.</i>";
  var emptyInl = [
    [
      { text: "➕ Add Channel", callback_data: "/fcAdd", style: "primary" },
      { text: "➕ Add Multiple Channels", callback_data: "/fcAddMultiple", style: "primary" }
    ],
    [{ text: "⬅️ Back to Force Channels", callback_data: "/adminForceChannel", style: "primary" }]
  ];
  if (request && request.data && request.message) {
    try {
      Api.editMessageText({
        message_id: request.message.message_id,
        text: emptyMsg,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: emptyInl }
      });
      return;
    } catch (e) {}
  }
  Api.sendMessage({
    chat_id: user.telegramid,
    text: emptyMsg,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: emptyInl }
  });
  return;
}

var txt = "📄 <b>Force Join Channels (" + forceChannels.length + ")</b>\n<code>———————————————————————</code>\n\n";
var inlkey = [];

for (var i = 0; i < forceChannels.length; i++) {
  var ch = forceChannels[i];
  var isExpired = ch.expired || (ch.expiryTime > 0 && now >= ch.expiryTime);
  if (isExpired && !ch.expired) {
    ch.expired = true;
  }

  var isEnabled = (ch.enabled !== false);
  var enableTxt = isEnabled ? "🟢 ENABLED" : "🔴 DISABLED";
  var statusTxt = isExpired ? "🔴 EXPIRED" : "🟢 ACTIVE";
  var remainingTxt = "Permanent";

  if (ch.expiryTime > 0) {
    if (isExpired) {
      remainingTxt = "Expired";
    } else {
      var remMs = ch.expiryTime - now;
      var remHours = Math.floor(remMs / (1000 * 60 * 60));
      var remMins = Math.floor((remMs % (1000 * 60 * 60)) / (1000 * 60));
      remainingTxt = remHours > 0 ? (remHours + "h " + remMins + "m left") : (remMins + "m left");
    }
  }

  txt += "<b>" + (i + 1) + ". " + escapeHtml(ch.name || ch.id) + "</b>\n";
  txt += "• ID: <code>" + escapeHtml(ch.id) + "</code> | Type: <code>" + (ch.type ? ch.type.toUpperCase() : "PUBLIC") + "</code>\n";
  txt += "• Status: " + enableTxt + (isExpired ? (" | " + statusTxt) : "") + " | Timer: <b>" + remainingTxt + "</b>\n";
  if (ch.link) {
    txt += "• Link: " + escapeHtml(ch.link) + "\n";
  }
  txt += "\n";

  // Enable/Disable and Remove actions per channel
  inlkey.push([
    { text: isEnabled ? ("⏸️ Disable #" + (i + 1)) : ("▶️ Enable #" + (i + 1)), callback_data: "/fcToggle " + i, style: "primary" },
    { text: "🗑️ Remove #" + (i + 1), callback_data: "/fcRemovePrompt " + i, style: "primary" }
  ]);
}

// Save any auto-expired updates
Bot.setProperty("forceChannels", forceChannels, "json");

var enforceAdmin = (Bot.getProperty("enforce_admin_force_join") === true);
inlkey.push([
  { text: enforceAdmin ? "🛡️ Check Admin on Links: ON" : "🛡️ Check Admin on Links: OFF", callback_data: "/fcAdminToggle", style: "primary" }
]);
inlkey.push([
  { text: "➕ Add Channel", callback_data: "/fcAdd", style: "primary" },
  { text: "➕ Add Multiple", callback_data: "/fcAddMultiple", style: "primary" }
]);
inlkey.push([
  { text: "🗑️ Clear All", callback_data: "/clearForce", style: "primary" },
  { text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }
]);

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: txt,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: inlkey }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: txt,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: inlkey }
});
