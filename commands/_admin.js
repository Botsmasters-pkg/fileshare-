/*CMD
  command: /admin
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: /adminpanel
  group: 
CMD*/

if (!user) return;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;

if (!isAdmin) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "🚫 <b>Access Denied: Admins Only.</b>",
    parse_mode: "HTML"
  });
  return;
}

Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var curBotId = (bot && bot.id) ? bot.id : 0;
var rawBotUser = Bot.getProperty("bot_username");
if (bot && bot.name && rawBotUser === bot.name && curBotId && !Bot.getProperty("bot_username_verified_" + curBotId)) {
  rawBotUser = null;
}
if (!rawBotUser || (curBotId && !Bot.getProperty("bot_username_verified_" + curBotId))) {
  if (bot && bot.username) {
    rawBotUser = bot.username.replace("@", "").trim();
    Bot.setProperty("bot_username", rawBotUser, "string");
    if (curBotId) {
      Bot.setProperty("bb_bot_id", curBotId, "integer");
      Bot.setProperty("bot_username_verified_" + curBotId, true, "boolean");
    }
  } else {
    try { Api.getMe({ on_result: "/onGetBotUsername" }); } catch (e) {}
  }
}
var botUsername = (rawBotUser || (bot && bot.username) || (bot && bot.name) || "bot").replace("@", "");

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Exact 10 Admin Panel Options (Section 8)
var keyb = [
  [
    { text: "📤 Upload File", callback_data: "📝 Upload Files", style: "primary" },
    { text: "📂 Manage Files", callback_data: "/myfiles 1", style: "primary" }
  ],
  [
    { text: "📊 Traffic Management", callback_data: "/traffic", style: "primary" },
    { text: "📢 Broadcast System", callback_data: "/adminBroadcast", style: "primary" }
  ],
  [
    { text: "📡 Post Channel", callback_data: "/adminPostChannels", style: "primary" },
    { text: "➕ Add Multiple Post Channels", callback_data: "/pcAddMultiple", style: "primary" }
  ],
  [
    { text: "📋 Manage Force Join Channels", callback_data: "/adminForceChannel", style: "primary" },
    { text: "👥 User Management", callback_data: "/adminUsers 1", style: "primary" }
  ],
  [
    { text: "📈 Bot Statistics", callback_data: "/adminStats", style: "primary" },
    { text: "⚙️ Bot Settings", callback_data: "/adminSettings", style: "primary" }
  ],
  [
    { text: "⬅️ Back to Main Menu", callback_data: "/showMenu", style: "primary" }
  ]
];

var msg = "🛠 <b>Admin Control Panel</b>\n" +
  "<code>———————————————————————</code>\n" +
  "• <b>Admin ID:</b> <code>" + escapeHtml(user.telegramid) + "</code>\n" +
  "• <b>Bot:</b> @" + escapeHtml(botUsername) + "\n\n" +
  "Select a management option below:";

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: msg,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyb }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: msg,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: keyb }
});
