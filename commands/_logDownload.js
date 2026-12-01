/*CMD
  command: /logDownload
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

var trafficKey = params.trim();
var file = Bot.getProperty("file_" + trafficKey);
var targetFileName = (file && (file.fileName || file.file_name)) ? (file.fileName || file.file_name) : "File";

var uFirst = user.first_name || "";
var uLast = user.last_name || "";
var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";
var firstOnly = uFirst || uFull;

try {
  var isoNow = new Date().toISOString();
  var datePart = isoNow.slice(0, 10);
  var timePart = isoNow.slice(11, 19);
  var displayTime = datePart + " " + timePart;

  // 1. Atomic per-(file, user) record
  var perUserKey = "dl_user_" + trafficKey + "_" + user.telegramid;
  var perUserRec = Bot.getProperty(perUserKey);
  var isNewUniqueForFile = (!perUserRec || typeof perUserRec !== "object");

  if (isNewUniqueForFile) {
    perUserRec = {
      id: user.telegramid,
      firstName: firstOnly,
      fullName: uFull,
      username: user.username || "",
      downloads: 1,
      firstAt: displayTime,
      lastAt: displayTime
    };
  } else {
    perUserRec.firstName = firstOnly;
    perUserRec.fullName = uFull;
    perUserRec.username = user.username || "";
    perUserRec.downloads = (perUserRec.downloads || 1) + 1;
    perUserRec.lastAt = displayTime;
  }
  Bot.setProperty(perUserKey, perUserRec, "json");

  Bot.setProperty("user_dl_count_" + user.telegramid, (Bot.getProperty("user_dl_count_" + user.telegramid, 0) || 0) + 1, "integer");
  if (isNewUniqueForFile) {
    var uDlFiles = Bot.getProperty("user_dl_files_" + user.telegramid, []);
    if (!Array.isArray(uDlFiles)) uDlFiles = [];
    if (uDlFiles.indexOf(trafficKey) === -1) {
      uDlFiles.push(trafficKey);
      if (uDlFiles.length > 500) uDlFiles = uDlFiles.slice(-500);
      Bot.setProperty("user_dl_files_" + user.telegramid, uDlFiles, "json");
    }
    Bot.setProperty("total_unique_downloads_count", (Bot.getProperty("total_unique_downloads_count", 0) || 0) + 1, "integer");
  }

  // 2. Per-file aggregate traffic (Unique Users + separate Download History)
  var traffic = Bot.getProperty("traffic_" + trafficKey, { count: 0, uniqueCount: 0, totalDownloads: 0, downloaders: [], history: [] });
  if (!traffic || typeof traffic !== "object") {
    traffic = { count: 0, uniqueCount: 0, totalDownloads: 0, downloaders: [], history: [] };
  }
  if (!Array.isArray(traffic.downloaders)) traffic.downloaders = [];
  if (!Array.isArray(traffic.history)) traffic.history = [];

  var cleanDownloaders = [];
  var seenIds = {};
  var foundInList = false;

  for (var k = 0; k < traffic.downloaders.length; k++) {
    var entry = traffic.downloaders[k];
    if (entry && entry.id && !seenIds[entry.id]) {
      seenIds[entry.id] = true;
      if (entry.id == user.telegramid) {
        foundInList = true;
        entry.date = displayTime;
        entry.name = uFull;
        entry.firstName = firstOnly;
        entry.username = user.username || "";
        entry.downloads = perUserRec.downloads;
      }
      cleanDownloaders.push(entry);
    }
  }

  if (!foundInList) {
    cleanDownloaders.push({
      id: user.telegramid,
      name: uFull,
      firstName: firstOnly,
      username: user.username || "",
      downloads: perUserRec.downloads,
      date: displayTime,
      firstDate: perUserRec.firstAt
    });
  }
  if (cleanDownloaders.length > 100) {
    cleanDownloaders = cleanDownloaders.slice(-100);
  }
  traffic.downloaders = cleanDownloaders;

  if (isNewUniqueForFile) {
    traffic.uniqueCount = Math.max(cleanDownloaders.length, (typeof traffic.uniqueCount === "number" ? traffic.uniqueCount : cleanDownloaders.length - 1) + 1);
  } else {
    traffic.uniqueCount = Math.max(cleanDownloaders.length, (typeof traffic.uniqueCount === "number" ? traffic.uniqueCount : cleanDownloaders.length));
  }
  traffic.count = traffic.uniqueCount;
  traffic.totalDownloads = (typeof traffic.totalDownloads === "number" ? traffic.totalDownloads : Math.max(0, traffic.history.length)) + 1;

  traffic.history.push({
    userId: user.telegramid,
    username: user.username || "",
    firstName: firstOnly,
    fileName: targetFileName,
    fileId: trafficKey,
    date: datePart,
    time: timePart,
    timestamp: isoNow
  });
  if (traffic.history.length > 150) {
    traffic.history = traffic.history.slice(-150);
  }

  Bot.setProperty("traffic_" + trafficKey, traffic, "json");
  Bot.setProperty("total_downloads_count", (Bot.getProperty("total_downloads_count", 0) || 0) + 1, "integer");

  // 3. Global Download History
  var downloadLogs = Bot.getProperty("downloadLogs", []);
  if (!Array.isArray(downloadLogs)) { downloadLogs = []; }
  downloadLogs.push({
    fileId: trafficKey,
    fileUniqueId: trafficKey,
    fileName: targetFileName,
    downloaderId: user.telegramid,
    downloaderFirstName: firstOnly,
    downloaderName: uFull,
    downloaderUsername: user.username || "",
    date: datePart,
    time: timePart,
    timestamp: isoNow
  });
  if (downloadLogs.length > 200) {
    downloadLogs = downloadLogs.slice(-200);
  }
  Bot.setProperty("downloadLogs", downloadLogs, "json");
} catch (logErr) {}
