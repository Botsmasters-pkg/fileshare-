/*CMD
  command: /fcStepType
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

if (!params) return;
var type = params.trim().toLowerCase();

// Reset all temporary state for clean flow
Bot.setProperty("temp_fc_type_" + user.telegramid, type, "string");
Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");

var msg = "";
if (type === "public") {
  Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_public", "string");
  msg = "📢 <b>Add Public Channel</b>\n" +
    "<code>———————————————————————</code>\n\n" +
    "👉 <b>Send only the Public Channel Link or @Username:</b>\n" +
    "• Link: <code>https://t.me/MyChannel</code>\n" +
    "• Username: <code>@MyChannel</code>\n" +
    "• Or forward any post from that channel here.\n\n" +
    "<i>(Bot must be Administrator in the channel)</i>";
} else if (type === "request") {
  Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_chatid", "string");
  msg = "📩 <b>Add Private Join Request Channel</b>\n" +
    "<code>———————————————————————</code>\n\n" +
    "👉 <b>Send Channel Chat ID &amp; Join Request Link:</b>\n" +
    "• Send both together: <code>-1004307092136 | https://t.me/+InviteLink</code>\n" +
    "• Or send Chat ID <code>-1004307092136</code> (or forward a post) — bot will ask for the link in Step 2.\n\n" +
    "⚡ <i>Note: Pending join requests are verified automatically (Admin approval NOT required). Give the bot 'Invite Users via Link' admin right in the channel.</i>";
} else {
  Bot.setProperty("admin_state_" + user.telegramid, "waiting_fc_chatid", "string");
  msg = "🔒 <b>Add Private Channel</b>\n" +
    "<code>———————————————————————</code>\n\n" +
    "👉 <b>Send Channel Chat ID &amp; Private Invite Link:</b>\n" +
    "• Send both together: <code>-1004307092136 | https://t.me/+InviteLink</code>\n" +
    "• Or send Chat ID <code>-1004307092136</code> (or forward a post) — bot will ask for the link in Step 2.\n\n" +
    "<i>(Bot must be Administrator in the channel)</i>";
}

var cancelPrimaryKeyboard = [
  [{ text: "❌ Cancel", style: "primary" }]
];

if (request.data) {
  try {
    Api.deleteMessage({ message_id: request.message.message_id, on_error: "/noop" });
  } catch (e) {}
}

Api.sendMessage({
  chat_id: (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : (typeof user !== "undefined" && user && user.telegramid ? user.telegramid : null),
  text: msg,
  parse_mode: "HTML",
  reply_markup: { keyboard: cancelPrimaryKeyboard, resize_keyboard: true }
});
