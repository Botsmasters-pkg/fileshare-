/*CMD
  command: /adminUsers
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

var page = parseInt((params || "1").trim());
if (isNaN(page) || page < 1) page = 1;

var allUsers = Bot.getProperty("allBotUsers", []);
if (!Array.isArray(allUsers)) allUsers = [];

var activeCount = 0;
var blockedCount = 0;
var userProfiles = [];

for (var i = 0; i < allUsers.length; i++) {
  var uid = allUsers[i];
  var uInfo = Bot.getProperty("userInfo_" + uid, {}) || {};
  var status = (uInfo.status === "blocked") ? "blocked" : "active";
  if (status === "blocked") blockedCount++;
  else activeCount++;

  userProfiles.push({
    id: uid,
    firstName: uInfo.first_name || uInfo.full_name || ("User #" + uid),
    username: uInfo.username || "",
    status: status,
    joinedAt: uInfo.joined_at ? uInfo.joined_at.slice(0, 10) : "N/A",
    totalDl: Bot.getProperty("user_dl_count_" + uid, 0) || 0
  });
}

var totalUsers = Math.max(allUsers.length, Bot.getProperty("total_users_count", 0) || 0);
var pageSize = 8;
var reversed = userProfiles.slice().reverse();
var totalPages = Math.max(1, Math.ceil(reversed.length / pageSize));
if (page > totalPages) page = totalPages;
var pageSlice = reversed.slice((page - 1) * pageSize, page * pageSize);

var txt = "👥 <b>User Management</b>\n" +
  "<code>———————————————————————</code>\n\n" +
  "• <b>Total Users:</b> <b>" + totalUsers + "</b>\n" +
  "• <b>Active Users:</b> <b>" + activeCount + "</b>\n" +
  "• <b>Blocked Users:</b> <b>" + blockedCount + "</b>\n\n";

var keyb = [];
if (pageSlice.length === 0) {
  txt += "<i>No registered users yet.</i>";
} else {
  txt += "<b>📋 Registered Users (Page " + page + "/" + totalPages + "):</b>\n";
  for (var k = 0; k < pageSlice.length; k++) {
    var u = pageSlice[k];
    var uHandle = u.username ? ("@" + u.username.replace("@", "")) : "No username";
    var badge = (u.status === "blocked") ? "🔴 Blocked" : "🟢 Active";

    txt += "• <b>" + escapeHtml(u.firstName) + "</b> (" + escapeHtml(uHandle) + ") " + badge + "\n" +
      "  └ ID: <code>" + u.id + "</code> | Reg: <i>" + escapeHtml(u.joinedAt) + "</i> | DLs: <b>" + u.totalDl + "</b>\n";

    keyb.push([
      { text: "👤 " + u.firstName.slice(0, 16) + " (#" + u.id + ")", callback_data: "/adminUserView " + u.id + " " + page, style: "primary" }
    ]);
  }
}

if (totalPages > 1) {
  var pRow = [];
  if (page > 1) pRow.push({ text: "⬅️ Prev", callback_data: "/adminUsers " + (page - 1), style: "primary" });
  pRow.push({ text: "📄 " + page + "/" + totalPages, callback_data: "/adminUsers " + page, style: "primary" });
  if (page < totalPages) pRow.push({ text: "Next ➡️", callback_data: "/adminUsers " + (page + 1), style: "primary" });
  keyb.push(pRow);
}

keyb.push([
  { text: "🔄 Refresh", callback_data: "/adminUsers " + page, style: "primary" },
  { text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }
]);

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
