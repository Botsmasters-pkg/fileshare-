/*CMD
  command: /adminUserView
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!user || !params) return;

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var parts = params.trim().split(/\s+/);
var targetUid = parts[0];
var backPage = parts[1] || "1";

var uInfo = Bot.getProperty("userInfo_" + targetUid, {}) || {};
var totalDl = Bot.getProperty("user_dl_count_" + targetUid, 0) || 0;
var uniqueFiles = Bot.getProperty("user_dl_files_" + targetUid, []);
if (!Array.isArray(uniqueFiles)) uniqueFiles = [];

var status = (uInfo.status === "blocked") ? "🔴 Blocked" : "🟢 Active";
var uHandle = uInfo.username ? ("@" + uInfo.username.replace("@", "")) : "No username";
var regDate = uInfo.joined_at ? uInfo.joined_at.slice(0, 19).replace("T", " ") : "N/A";

var txt = "👤 <b>User Profile Details</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• <b>User ID:</b> <code>" + escapeHtml(targetUid) + "</code>\n" +
  "• <b>First Name:</b> <b>" + escapeHtml(uInfo.first_name || uInfo.full_name || "N/A") + "</b>\n" +
  "• <b>Username:</b> " + escapeHtml(uHandle) + "\n" +
  "• <b>Status:</b> " + status + "\n" +
  "• <b>Registration Date:</b> <i>" + escapeHtml(regDate) + "</i>\n\n" +
  "📥 <b>Download Activity:</b>\n" +
  "• <b>Total Downloads:</b> <b>" + totalDl + "</b>\n" +
  "• <b>Unique Files Downloaded:</b> <b>" + uniqueFiles.length + "</b>";

var keyb = [
  [{ text: "⬅️ Back to User List", callback_data: "/adminUsers " + backPage, style: "primary" }],
  [{ text: "🛠 Admin Panel", callback_data: "/admin", style: "primary" }]
];

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: txt,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: keyb }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: txt,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: keyb }
});
