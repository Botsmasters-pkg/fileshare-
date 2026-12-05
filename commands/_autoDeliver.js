/*CMD
  command: /autoDeliver
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

var parts = (params || "").trim().split(/\s+/);
var targetUid = parts[0] || "";
var targetId = parts.slice(1).join(" ").trim();
if (!targetUid) return;

// Single-delivery guard for concurrent join events
var pendingNow = Bot.getProperty("pending_file_" + targetUid, "");
var promptMsgId = Bot.getProperty("pending_prompt_msg_" + targetUid, "");
if ((!pendingNow || pendingNow === "none") && !promptMsgId) return;

Bot.setProperty("pending_file_" + targetUid, "", "string");
if (promptMsgId) {
  Bot.setProperty("pending_prompt_msg_" + targetUid, "", "string");
  try {
    Api.deleteMessage({ chat_id: targetUid, message_id: parseInt(promptMsgId), on_error: "/noop" });
  } catch (e) {}
}

if (!targetId || targetId === "none") {
  Api.sendMessage({
    chat_id: targetUid,
    text: "✅ <b>Verified</b>\n<code>———————————————————————</code>\n\nAll channels verified successfully. You now have full access to download files.",
    parse_mode: "HTML"
  });
  return;
}

function escapeHtml(str) {
  if (!str) return "";
  return str.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function balanceTelegramHtml(html, isMedia) {
  if (!html) return "";
  var str = html.toString();
  if (isMedia) {
    str = str.replace(/<\/?(?:blockquote|expandable_blockquote)[^>]*>/gi, "");
  }
  var tagRegex = /<\/?([a-z0-9_-]+)(?:\s+[^>]*)?>/gi;
  var result = "";
  var lastIndex = 0;
  var stack = [];
  var match;
  var allowedTags = isMedia
    ? ["b", "strong", "i", "em", "u", "ins", "s", "strike", "del", "code", "pre", "tg-spoiler", "a"]
    : ["b", "strong", "i", "em", "u", "ins", "s", "strike", "del", "code", "pre", "tg-spoiler", "a", "blockquote", "expandable_blockquote"];

  while ((match = tagRegex.exec(str)) !== null) {
    var fullTag = match[0];
    var tagName = match[1].toLowerCase();
    var isClose = fullTag.charAt(1) === "/";
    result += str.slice(lastIndex, match.index);
    lastIndex = tagRegex.lastIndex;
    if (allowedTags.indexOf(tagName) === -1) continue;
    if (!isClose) {
      stack.push(tagName);
      result += fullTag;
    } else {
      var stackIdx = stack.lastIndexOf(tagName);
      if (stackIdx !== -1) {
        while (stack.length - 1 > stackIdx) {
          result += "</" + stack.pop() + ">";
        }
        stack.pop();
        result += "</" + tagName + ">";
      }
    }
  }
  result += str.slice(lastIndex);
  while (stack.length > 0) {
    result += "</" + stack.pop() + ">";
  }
  return result;
}

var file = Bot.getProperty("file_" + targetId) || Bot.getProperty(targetId) || Bot.getProperty(targetUid + "" + targetId);
if (!file) {
  Api.sendMessage({
    chat_id: targetUid,
    text: "⚠️ <b>File not found or link has expired.</b>",
    parse_mode: "HTML"
  });
  return;
}

var targetFileId = file.fileId || file.file_id || targetId;
var targetFileName = file.fileName || file.file_name || "File";
var targetFileType = file.fileType || "document";
var botUsername = (Bot.getProperty("bot_username") || (bot && bot.username) || (bot && bot.name) || "bot").replace("@", "");
var rawFileCap = (file.caption && file.caption.trim() !== "") ? file.caption.trim() : "";
var cleanCaption = balanceTelegramHtml(rawFileCap, true);

var caption = "";
if (cleanCaption) {
  caption += cleanCaption + "\n\n<code>———————————————————————</code>\n";
}
caption += "📦 <b>Name:</b> <code>" + escapeHtml(targetFileName) + "</code>\n" +
  (file.fileSize ? ("📊 <b>Size:</b> " + escapeHtml(file.fileSize) + "\n\n") : "\n") +
  "🤖 <i>Downloaded via <a href=\"https://t.me/" + escapeHtml(botUsername) + "\">@" + escapeHtml(botUsername) + "</a></i>";
caption = balanceTelegramHtml(caption, true);

function sendMediaSafe(type, p) {
  try {
    if (type === "photo") Api.sendPhoto(p);
    else if (type === "video") Api.sendVideo(p);
    else if (type === "animation" || type === "gif") Api.sendAnimation(p);
    else if (type === "voice") Api.sendVoice(p);
    else if (type === "audio") Api.sendAudio(p);
    else Api.sendDocument(p);
  } catch (err) {
    try {
      var plainParams = { chat_id: p.chat_id };
      if (p.photo) plainParams.photo = p.photo;
      if (p.video) plainParams.video = p.video;
      if (p.animation) plainParams.animation = p.animation;
      if (p.voice) plainParams.voice = p.voice;
      if (p.audio) plainParams.audio = p.audio;
      if (p.document) plainParams.document = p.document;
      if (p.caption) plainParams.caption = p.caption.replace(/<[^>]+>/g, "");
      if (type === "photo") Api.sendPhoto(plainParams);
      else if (type === "video") Api.sendVideo(plainParams);
      else if (type === "animation" || type === "gif") Api.sendAnimation(plainParams);
      else if (type === "voice") Api.sendVoice(plainParams);
      else if (type === "audio") Api.sendAudio(plainParams);
      else Api.sendDocument(plainParams);
    } catch (e2) {}
  }
}

if (targetFileType === "text") {
  var deliverText = file.textContent || file.caption || targetFileName || "";
  try {
    Api.sendMessage({ chat_id: targetUid, text: deliverText, parse_mode: "HTML" });
  } catch (err) {
    Api.sendMessage({ chat_id: targetUid, text: deliverText.replace(/<[^>]+>/g, "") });
  }
} else if (targetFileType === "photo") {
  sendMediaSafe("photo", { chat_id: targetUid, photo: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "video") {
  sendMediaSafe("video", { chat_id: targetUid, video: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "animation" || targetFileType === "gif") {
  sendMediaSafe("animation", { chat_id: targetUid, animation: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "voice") {
  sendMediaSafe("voice", { chat_id: targetUid, voice: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "audio") {
  sendMediaSafe("audio", { chat_id: targetUid, audio: targetFileId, caption: caption, parse_mode: "HTML" });
} else {
  sendMediaSafe("document", { chat_id: targetUid, document: targetFileId, caption: caption, parse_mode: "HTML" });
}

try {
  var trafficKey = file.uniqueKey || file.fileUniqueId || file.file_unique_id || targetId;
  var uInfo = Bot.getProperty("userInfo_" + targetUid, {}) || {};
  var uFull = uInfo.full_name || ("User " + targetUid);
  var firstOnly = uInfo.first_name || uFull;
  var uName = (uInfo.username || "").replace("@", "");
  var isoNow = new Date().toISOString();
  var datePart = isoNow.slice(0, 10);
  var timePart = isoNow.slice(11, 19);
  var displayTime = datePart + " " + timePart;

  var perUserKey = "dl_user_" + trafficKey + "_" + targetUid;
  var perUserRec = Bot.getProperty(perUserKey);
  var isNewUnique = (!perUserRec || typeof perUserRec !== "object");
  if (isNewUnique) {
    perUserRec = {
      id: targetUid,
      firstName: firstOnly,
      fullName: uFull,
      username: uName,
      downloads: 1,
      firstAt: displayTime,
      lastAt: displayTime
    };
  } else {
    perUserRec.downloads = (perUserRec.downloads || 1) + 1;
    perUserRec.lastAt = displayTime;
  }
  Bot.setProperty(perUserKey, perUserRec, "json");
  Bot.setProperty("user_dl_count_" + targetUid, (Bot.getProperty("user_dl_count_" + targetUid, 0) || 0) + 1, "integer");

  if (isNewUnique) {
    var uDlFiles = Bot.getProperty("user_dl_files_" + targetUid, []);
    if (!Array.isArray(uDlFiles)) uDlFiles = [];
    if (uDlFiles.indexOf(trafficKey) === -1) {
      uDlFiles.push(trafficKey);
      if (uDlFiles.length > 500) uDlFiles = uDlFiles.slice(-500);
      Bot.setProperty("user_dl_files_" + targetUid, uDlFiles, "json");
    }
    Bot.setProperty("total_unique_downloads_count", (Bot.getProperty("total_unique_downloads_count", 0) || 0) + 1, "integer");
  }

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
      if (entry.id == targetUid) {
        foundInList = true;
        entry.date = displayTime;
        entry.name = uFull;
        entry.firstName = firstOnly;
        entry.username = uName;
        entry.downloads = perUserRec.downloads;
      }
      cleanDownloaders.push(entry);
    }
  }
  if (!foundInList) {
    cleanDownloaders.push({
      id: targetUid,
      name: uFull,
      firstName: firstOnly,
      username: uName,
      downloads: perUserRec.downloads,
      date: displayTime,
      firstDate: perUserRec.firstAt
    });
  }
  if (cleanDownloaders.length > 100) cleanDownloaders = cleanDownloaders.slice(-100);
  traffic.downloaders = cleanDownloaders;
  traffic.uniqueCount = isNewUnique
    ? Math.max(cleanDownloaders.length, (typeof traffic.uniqueCount === "number" ? traffic.uniqueCount : cleanDownloaders.length - 1) + 1)
    : Math.max(cleanDownloaders.length, (typeof traffic.uniqueCount === "number" ? traffic.uniqueCount : cleanDownloaders.length));
  traffic.count = traffic.uniqueCount;
  traffic.totalDownloads = (typeof traffic.totalDownloads === "number" ? traffic.totalDownloads : Math.max(0, traffic.history.length)) + 1;
  traffic.history.push({
    userId: targetUid,
    username: uName,
    firstName: firstOnly,
    fileName: targetFileName,
    fileId: trafficKey,
    date: datePart,
    time: timePart,
    timestamp: isoNow
  });
  if (traffic.history.length > 150) traffic.history = traffic.history.slice(-150);
  Bot.setProperty("traffic_" + trafficKey, traffic, "json");

  Bot.setProperty("total_downloads_count", (Bot.getProperty("total_downloads_count", 0) || 0) + 1, "integer");

  var downloadLogs = Bot.getProperty("downloadLogs", []);
  if (!Array.isArray(downloadLogs)) downloadLogs = [];
  downloadLogs.push({
    fileId: trafficKey,
    fileUniqueId: trafficKey,
    fileName: targetFileName,
    downloaderId: targetUid,
    downloaderFirstName: firstOnly,
    downloaderName: uFull,
    downloaderUsername: uName,
    date: datePart,
    time: timePart,
    timestamp: isoNow
  });
  if (downloadLogs.length > 200) downloadLogs = downloadLogs.slice(-200);
  Bot.setProperty("downloadLogs", downloadLogs, "json");
} catch (logErr) {}
