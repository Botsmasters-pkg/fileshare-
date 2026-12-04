/*CMD
  command: /adminPostChannels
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

Bot.setProperty("admin_state_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var postChannels = Bot.getProperty("postChannels", []);
if (!Array.isArray(postChannels)) postChannels = [];

var enabledCount = 0;
var disabledCount = 0;
for (var i = 0; i < postChannels.length; i++) {
  if (postChannels[i] && postChannels[i].enabled === false) {
    disabledCount++;
  } else if (postChannels[i]) {
    enabledCount++;
  }
}

var autoPost = Bot.getProperty("auto_post_enabled");
var isAutoOn = (autoPost !== false);
var requirePostJoin = Bot.getProperty("require_post_channels_join");
var isReqJoinOn = (requirePostJoin !== false);

var msg = "📡 <b>Post Channel Management</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "Automatically share newly uploaded files &amp; links to your configured Post Channels.\n\n" +
  "📊 <b>Overview:</b>\n" +
  "• Enabled Post Channels: <b>" + enabledCount + "</b>\n" +
  "• Disabled Post Channels: <b>" + disabledCount + "</b>\n" +
  "• Total Post Channels: <b>" + postChannels.length + "</b>\n" +
  "• Auto-Post on Upload: " + (isAutoOn ? "🟢 <b>ON</b>" : "🔴 <b>OFF</b>") + "\n" +
  "• Force-Join Post Channels: " + (isReqJoinOn ? "🟢 <b>ON</b>" : "🔴 <b>OFF</b>") + "\n\n" +
  "Select an option below:";

var keyb = [
  [
    { text: "➕ Add Post Channel", callback_data: "/pcAdd", style: "primary" },
    { text: "➕ Add Multiple Post Channels", callback_data: "/pcAddMultiple", style: "primary" }
  ],
  [
    { text: "📋 View Post Channels (" + postChannels.length + ")", callback_data: "/pcList", style: "primary" },
    { text: isAutoOn ? "⏸️ Auto-Post: ON" : "▶️ Auto-Post: OFF", callback_data: "/pcAutoToggle", style: "primary" }
  ],
  [
    { text: isReqJoinOn ? "🔒 Require Join: ON" : "🔓 Require Join: OFF", callback_data: "/pcReqToggle", style: "primary" },
    { text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }
  ]
];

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
