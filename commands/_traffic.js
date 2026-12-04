/*CMD
  command: /traffic
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 📊 traffic, traffic
  group: 
CMD*/

if (!user) return;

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
    text: "🚫 <b>Access Denied:</b> Only administrators can view download traffic.",
    parse_mode: "HTML"
  });
  return;
}

var parts = (params || "").trim().split(/\s+/);
var mode = (parts[0] === "history" || parts[0] === "files") ? parts[0] : "unique";
var page = parseInt(parts[1] || "1");
if (isNaN(page) || page < 1) page = 1;

var files = Bot.getProperty("uploads", []);
if (!Array.isArray(files) || files.length === 0) {
  files = Bot.getProperty("userFiles_" + user.telegramid, []);
}
if (!Array.isArray(files)) files = [];

var downloadLogs = Bot.getProperty("downloadLogs", []);
if (!Array.isArray(downloadLogs)) downloadLogs = [];

var totalFiles = files.length;
var totalUniqueDownloads = 0;
var totalDownloadHits = 0;

// Build flat unique (user, file) records across all files
var uniquePairs = [];
for (var f = 0; f < files.length; f++) {
  var fObj = files[f];
  if (!fObj || fObj.status === "deleted") continue;
  var fKey = fObj.uniqueKey || fObj.fileUniqueId;
  var fName = fObj.fileName || "File";
  var tr = Bot.getProperty("traffic_" + fKey, { count: 0, uniqueCount: 0, totalDownloads: 0, downloaders: [] });

  var uCount = (typeof tr.uniqueCount === "number") ? tr.uniqueCount : (tr.count || 0);
  var tCount = (typeof tr.totalDownloads === "number") ? tr.totalDownloads : uCount;
  totalUniqueDownloads += uCount;
  totalDownloadHits += tCount;

  var dList = Array.isArray(tr.downloaders) ? tr.downloaders : [];
  var seenU = {};
  for (var d = dList.length - 1; d >= 0; d--) {
    var dItem = dList[d];
    if (dItem && dItem.id && !seenU[dItem.id]) {
      seenU[dItem.id] = true;
      var perRec = Bot.getProperty("dl_user_" + fKey + "_" + dItem.id);
      uniquePairs.push({
        fileKey: fKey,
        fileName: fName,
        userId: dItem.id,
        firstName: (perRec && perRec.firstName) ? perRec.firstName : (dItem.firstName || dItem.name || "User"),
        username: dItem.username || "",
        downloads: (perRec && perRec.downloads) ? perRec.downloads : (dItem.downloads || 1),
        lastAt: (perRec && perRec.lastAt) ? perRec.lastAt : (dItem.date || "")
      });
    }
  }
}

var globalTotalHits = Math.max(totalDownloadHits, Bot.getProperty("total_downloads_count", 0) || 0);
var globalUniqueHits = Math.max(totalUniqueDownloads, Bot.getProperty("total_unique_downloads_count", 0) || 0);

var txt = "📊 <b>Traffic Management System</b>\n" +
  "<code>———————————————————————</code>\n" +
  "📁 <b>Total Files:</b> <b>" + totalFiles + "</b>\n" +
  "👥 <b>Total Unique Users (per-file sum):</b> <b>" + globalUniqueHits + "</b>\n" +
  "📥 <b>Total Download Activities:</b> <b>" + globalTotalHits + "</b>\n\n";

var inlkey = [];
var pageSize = 8;

if (mode === "unique") {
  txt += "<b>A. 👥 UNIQUE USERS (1 entry per user per file)</b>\n";
  if (uniquePairs.length === 0) {
    txt += "<i>No unique download records yet.</i>";
  } else {
    var totalPagesU = Math.max(1, Math.ceil(uniquePairs.length / pageSize));
    if (page > totalPagesU) page = totalPagesU;
    var sliceU = uniquePairs.slice((page - 1) * pageSize, page * pageSize);

    for (var u = 0; u < sliceU.length; u++) {
      var up = sliceU[u];
      var uHandle = up.username ? ("@" + up.username.replace("@", "")) : "No username";
      txt += "• <b>" + escapeHtml(up.fileName) + "</b> (<code>" + escapeHtml(up.fileKey.slice(0, 12)) + "…</code>)\n" +
        "  └ 👤 " + escapeHtml(up.firstName) + " (" + escapeHtml(uHandle) + " | <code>" + up.userId + "</code>) — <b>" + up.downloads + " DLs</b> (Unique: <b>1</b>)\n";
    }

    if (totalPagesU > 1) {
      var pRowU = [];
      if (page > 1) pRowU.push({ text: "⬅️ Prev", callback_data: "/traffic unique " + (page - 1), style: "primary" });
      pRowU.push({ text: "📄 " + page + "/" + totalPagesU, callback_data: "/traffic unique " + page, style: "primary" });
      if (page < totalPagesU) pRowU.push({ text: "Next ➡️", callback_data: "/traffic unique " + (page + 1), style: "primary" });
      inlkey.push(pRowU);
    }
  }
} else if (mode === "history") {
  txt += "<b>B. 📜 DOWNLOAD HISTORY (Every download event)</b>\n";
  if (downloadLogs.length === 0) {
    txt += "<i>No download activity recorded yet.</i>";
  } else {
    var reversedLogs = downloadLogs.slice().reverse();
    var totalPagesH = Math.max(1, Math.ceil(reversedLogs.length / pageSize));
    if (page > totalPagesH) page = totalPagesH;
    var sliceH = reversedLogs.slice((page - 1) * pageSize, page * pageSize);

    for (var h = 0; h < sliceH.length; h++) {
      var log = sliceH[h];
      var lHandle = log.downloaderUsername ? ("@" + log.downloaderUsername.replace("@", "")) : "No username";
      var lFirst = log.downloaderFirstName || log.downloaderName || "User";
      var lDate = log.date || (log.timestamp ? log.timestamp.slice(0, 10) : "N/A");
      var lTime = log.time || (log.timestamp ? log.timestamp.slice(11, 19) : "");
      var lFileId = log.fileUniqueId || log.fileId || "N/A";

      txt += "• <b>" + escapeHtml(log.fileName || "File") + "</b> (ID: <code>" + escapeHtml(lFileId) + "</code>)\n" +
        "  └ 👤 " + escapeHtml(lFirst) + " (" + escapeHtml(lHandle) + " | <code>" + log.downloaderId + "</code>)\n" +
        "  └ 📅 " + escapeHtml(lDate) + " ⏰ " + escapeHtml(lTime) + "\n";
    }

    if (totalPagesH > 1) {
      var pRowH = [];
      if (page > 1) pRowH.push({ text: "⬅️ Prev", callback_data: "/traffic history " + (page - 1), style: "primary" });
      pRowH.push({ text: "📄 " + page + "/" + totalPagesH, callback_data: "/traffic history " + page, style: "primary" });
      if (page < totalPagesH) pRowH.push({ text: "Next ➡️", callback_data: "/traffic history " + (page + 1), style: "primary" });
      inlkey.push(pRowH);
    }
  }
} else {
  txt += "<b>C. 📁 FILE-WISE TRAFFIC SUMMARY</b>\n";
  if (files.length === 0) {
    txt += "<i>No files uploaded yet.</i>";
  } else {
    var fPageSize = 5;
    var totalPagesF = Math.max(1, Math.ceil(files.length / fPageSize));
    if (page > totalPagesF) page = totalPagesF;
    var sliceF = files.slice((page - 1) * fPageSize, page * fPageSize);

    for (var fi = 0; fi < sliceF.length; fi++) {
      var fl = sliceF[fi];
      var fk = fl.uniqueKey || fl.fileUniqueId;
      var ftr = Bot.getProperty("traffic_" + fk, { count: 0, uniqueCount: 0, totalDownloads: 0 });
      var fu = (typeof ftr.uniqueCount === "number") ? ftr.uniqueCount : (ftr.count || 0);
      var ft = (typeof ftr.totalDownloads === "number") ? ftr.totalDownloads : fu;
      var fn = fl.fileName || "File";

      txt += "• <b>" + escapeHtml(fn) + "</b>\n" +
        "  └ Unique Users: <b>" + fu + "</b> | Total Downloads: <b>" + ft + "</b>\n";
      inlkey.push([
        { text: "📊 Inspect: " + (fn.length > 20 ? fn.slice(0, 20) + "…" : fn), callback_data: "/fileTraffic " + fk, style: "primary" }
      ]);
    }

    if (totalPagesF > 1) {
      var pRowF = [];
      if (page > 1) pRowF.push({ text: "⬅️ Prev", callback_data: "/traffic files " + (page - 1), style: "primary" });
      pRowF.push({ text: "📄 " + page + "/" + totalPagesF, callback_data: "/traffic files " + page, style: "primary" });
      if (page < totalPagesF) pRowF.push({ text: "Next ➡️", callback_data: "/traffic files " + (page + 1), style: "primary" });
      inlkey.push(pRowF);
    }
  }
}

inlkey.push([
  { text: (mode === "unique" ? "• 👥 Unique Users •" : "👥 Unique Users"), callback_data: "/traffic unique 1", style: "primary" },
  { text: (mode === "history" ? "• 📜 Download History •" : "📜 Download History"), callback_data: "/traffic history 1", style: "primary" }
]);
inlkey.push([
  { text: (mode === "files" ? "• 📁 Per-File Traffic •" : "📁 Per-File Traffic"), callback_data: "/traffic files 1", style: "primary" },
  { text: "⬅️ Admin Panel", callback_data: "/admin", style: "primary" }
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
