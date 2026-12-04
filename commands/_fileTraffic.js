/*CMD
  command: /fileTraffic
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!params || !user) return;

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) {
  Api.sendMessage({
    chat_id: user.telegramid,
    text: "🚫 <b>Access Denied:</b> Only administrators can view download tracking.",
    parse_mode: "HTML"
  });
  return;
}

var parts = params.trim().split(/\s+/);
var uniqueId = parts[0];
var mode = (parts[1] === "history") ? "history" : "unique";
var page = parseInt(parts[2] || "1");
if (isNaN(page) || page < 1) page = 1;

var file = Bot.getProperty("file_" + uniqueId) || Bot.getProperty(user.telegramid + "" + uniqueId);
var fileName = file ? (file.fileName || "File") : ("File " + uniqueId);
var traffic = Bot.getProperty("traffic_" + uniqueId, { count: 0, uniqueCount: 0, totalDownloads: 0, downloaders: [], history: [] });

// Deduplicate unique users strictly by User ID
var rawDownloaders = Array.isArray(traffic.downloaders) ? traffic.downloaders : [];
var uniqueDownloaders = [];
var seenUsers = {};
for (var k = 0; k < rawDownloaders.length; k++) {
  var dEntry = rawDownloaders[k];
  if (dEntry && dEntry.id && !seenUsers[dEntry.id]) {
    seenUsers[dEntry.id] = true;
    uniqueDownloaders.push(dEntry);
  }
}

var uniqueCount = (typeof traffic.uniqueCount === "number") ? Math.max(uniqueDownloaders.length, traffic.uniqueCount) : uniqueDownloaders.length;
var historyList = Array.isArray(traffic.history) ? traffic.history : [];
var totalDownloads = (typeof traffic.totalDownloads === "number") ? Math.max(historyList.length, traffic.totalDownloads) : uniqueCount;

var txt = "📊 <b>File Traffic Report</b>\n" +
  "<code>———————————————————————</code>\n" +
  "📦 <b>File:</b> <code>" + escapeHtml(fileName) + "</code>\n" +
  "🆔 <b>File ID:</b> <code>" + escapeHtml(uniqueId) + "</code>\n" +
  "👥 <b>Total Unique Users:</b> <b>" + uniqueCount + "</b>\n" +
  "📥 <b>Total Downloads:</b> <b>" + totalDownloads + "</b>\n\n";

var pageSize = 8;
var navKey = [];

if (mode === "unique") {
  txt += "<b>A. 👥 UNIQUE USERS</b>\n";
  if (uniqueDownloaders.length === 0) {
    txt += "<i>No downloads recorded yet.</i>";
  } else {
    var reversedU = uniqueDownloaders.slice().reverse();
    var totalPagesU = Math.max(1, Math.ceil(reversedU.length / pageSize));
    if (page > totalPagesU) page = totalPagesU;
    var sliceU = reversedU.slice((page - 1) * pageSize, page * pageSize);

    for (var i = 0; i < sliceU.length; i++) {
      var u = sliceU[i];
      var perRec = Bot.getProperty("dl_user_" + uniqueId + "_" + u.id);
      var dlTimes = (perRec && perRec.downloads) ? perRec.downloads : (u.downloads || 1);
      var fName = (perRec && perRec.firstName) ? perRec.firstName : (u.firstName || u.name || "User");
      var uHandle = u.username ? ("@" + u.username.replace("@", "")) : "No username";

      txt += "• <b>" + escapeHtml(fName) + "</b> (" + escapeHtml(uHandle) + ")\n" +
        "  └ ID: <code>" + u.id + "</code> | Downloads: <b>" + dlTimes + "</b> | Unique Count: <b>1</b>\n";
    }

    if (totalPagesU > 1) {
      var pRowU = [];
      if (page > 1) pRowU.push({ text: "⬅️ Prev", callback_data: "/fileTraffic " + uniqueId + " unique " + (page - 1), style: "primary" });
      pRowU.push({ text: "📄 " + page + "/" + totalPagesU, callback_data: "/fileTraffic " + uniqueId + " unique " + page, style: "primary" });
      if (page < totalPagesU) pRowU.push({ text: "Next ➡️", callback_data: "/fileTraffic " + uniqueId + " unique " + (page + 1), style: "primary" });
      navKey.push(pRowU);
    }
  }
} else {
  txt += "<b>B. 📜 DOWNLOAD HISTORY</b>\n";
  if (historyList.length === 0) {
    txt += "<i>No download activity recorded yet.</i>";
  } else {
    var reversedH = historyList.slice().reverse();
    var totalPagesH = Math.max(1, Math.ceil(reversedH.length / pageSize));
    if (page > totalPagesH) page = totalPagesH;
    var sliceH = reversedH.slice((page - 1) * pageSize, page * pageSize);

    for (var h = 0; h < sliceH.length; h++) {
      var ev = sliceH[h];
      var hHandle = ev.username ? ("@" + ev.username.replace("@", "")) : "No username";
      txt += "• <b>" + escapeHtml(ev.firstName || "User") + "</b> (" + escapeHtml(hHandle) + ")\n" +
        "  └ ID: <code>" + ev.userId + "</code> | 📅 " + escapeHtml(ev.date || "") + " ⏰ " + escapeHtml(ev.time || "") + "\n";
    }

    if (totalPagesH > 1) {
      var pRowH = [];
      if (page > 1) pRowH.push({ text: "⬅️ Prev", callback_data: "/fileTraffic " + uniqueId + " history " + (page - 1), style: "primary" });
      pRowH.push({ text: "📄 " + page + "/" + totalPagesH, callback_data: "/fileTraffic " + uniqueId + " history " + page, style: "primary" });
      if (page < totalPagesH) pRowH.push({ text: "Next ➡️", callback_data: "/fileTraffic " + uniqueId + " history " + (page + 1), style: "primary" });
      navKey.push(pRowH);
    }
  }
}

navKey.push([
  { text: (mode === "unique" ? "• 👥 Unique Users •" : "👥 Unique Users"), callback_data: "/fileTraffic " + uniqueId + " unique 1", style: "primary" },
  { text: (mode === "history" ? "• 📜 Download History •" : "📜 Download History"), callback_data: "/fileTraffic " + uniqueId + " history 1", style: "primary" }
]);
navKey.push([
  { text: "⬅️ File Details", callback_data: "/fileinfo " + uniqueId, style: "primary" },
  { text: "📂 My Files", callback_data: "/myfiles 1", style: "primary" }
]);

if (request && request.data && request.message) {
  try {
    Api.editMessageText({
      message_id: request.message.message_id,
      text: txt,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: navKey }
    });
    return;
  } catch (e) {}
}

Api.sendMessage({
  chat_id: user.telegramid,
  text: txt,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: navKey }
});
