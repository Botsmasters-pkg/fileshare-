/*CMD
  command: /downloadDirect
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

// Dedup guard if parallel verification runId is provided
if (options && options.runId) {
  if (Bot.getProperty("delivered_run_" + options.runId)) return;
  Bot.setProperty("delivered_run_" + options.runId, true, "boolean");
}

// Fast-path: Skip redundant DB reads when already live-verified in this execution chain
if (!(options && options.verified === true)) {
  var isAdmin = (user.telegramid == 8805712913 || user.telegramid == "8805712913") || user.is_admin || (user.telegramid == Bot.getProperty("admin_id"));
  if (!isAdmin || Bot.getProperty("enforce_admin_force_join") === true) {
    var forceChannels = Bot.getProperty("forceChannels", []);
    var nowTime = Date.now();
    var hasActiveChannels = false;
    for (var fc = 0; fc < forceChannels.length; fc++) {
      var fch = forceChannels[fc];
      if (!fch || fch.enabled === false) continue;
      if (!fch.id || fch.id.indexOf("/fc") !== -1 || (fch.link && fch.link.indexOf("/fc") !== -1)) continue;
      if (!fch.expired && (fch.expiryTime <= 0 || nowTime < fch.expiryTime)) {
        hasActiveChannels = true;
        break;
      }
    }
    if (!hasActiveChannels && Bot.getProperty("require_post_channels_join") !== false) {
      var pChans = Bot.getProperty("postChannels", []);
      if (Array.isArray(pChans)) {
        for (var pc = 0; pc < pChans.length; pc++) {
          if (pChans[pc] && pChans[pc].enabled !== false && pChans[pc].id) {
            hasActiveChannels = true;
            break;
          }
        }
      }
    }
    if (hasActiveChannels) {
      var token = Bot.getProperty("live_verified_" + user.telegramid);
      if (token !== "verified") {
        Api.sendMessage({
          chat_id: user.telegramid,
          text: "⚠️ <b>Membership Verification Required</b>\n<code>———————————————————————</code>\n\nPlease open the shared link to verify your channel membership before downloading.",
          parse_mode: "HTML"
        });
        return;
      }
      Bot.setProperty("live_verified_" + user.telegramid, "", "string");
    }
  }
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
    var isClose = fullTag.charAt(1) === '/';

    result += str.slice(lastIndex, match.index);
    lastIndex = tagRegex.lastIndex;

    if (allowedTags.indexOf(tagName) === -1) {
      continue;
    }

    if (!isClose) {
      stack.push(tagName);
      result += fullTag;
    } else {
      var stackIdx = stack.lastIndexOf(tagName);
      if (stackIdx !== -1) {
        while (stack.length - 1 > stackIdx) {
          var unclosed = stack.pop();
          result += "</" + unclosed + ">";
        }
        stack.pop();
        result += "</" + tagName + ">";
      }
    }
  }

  result += str.slice(lastIndex);
  while (stack.length > 0) {
    var rem = stack.pop();
    result += "</" + rem + ">";
  }
  return result;
}

var targetId = params.trim();
var file = Bot.getProperty("file_" + targetId);
if (!file) {
  var id = targetId.slice(0, 10);
  var fil = targetId.slice(10, 40);
  file = Bot.getProperty(id + "" + fil) || Bot.getProperty(targetId);
}
if (!file && user) {
  file = Bot.getProperty(user.telegramid + "" + targetId);
}
if (!file) {
  // If targetId is a unique token and not found in database, notify user immediately
  if (targetId.indexOf("BQADAQAD") === 0 || targetId.length < 50) {
    Api.sendMessage({
      chat_id: user.telegramid,
      text: "⚠️ <b>File not found or link has expired.</b>\n<code>———————————————————————</code>\n\nPlease check the link or contact the owner.",
      parse_mode: "HTML"
    });
    return;
  }
}

// targetFileId is either from database record or targetId directly (Telegram File ID)
var targetFileId = (file && (file.fileId || file.file_id)) ? (file.fileId || file.file_id) : targetId;
var targetUniqueId = (file && (file.fileUniqueId || file.file_unique_id)) ? (file.fileUniqueId || file.file_unique_id) : targetId;
var targetFileName = (file && (file.fileName || file.file_name)) ? (file.fileName || file.file_name) : "File";
var targetFileType = (file && file.fileType) ? file.fileType : "document";

// DELIVERY-FIRST: Send media immediately after 1 DB read so user receives file in <1s!
var botUsername = (Bot.getProperty("bot_username") || (bot && bot.username) || (bot && bot.name) || "bot").replace("@", "");
var rawFileCap = (file && file.caption && file.caption.trim() !== "") ? file.caption.trim() : "";
var cleanCaption = balanceTelegramHtml(rawFileCap, true);

var caption = "";
if (cleanCaption) {
  caption += cleanCaption + "\n\n<code>———————————————————————</code>\n";
}
caption += "📦 <b>Name:</b> <code>" + escapeHtml(targetFileName) + "</code>\n" +
  (file && file.fileSize ? ("📊 <b>Size:</b> " + escapeHtml(file.fileSize) + "\n\n") : "\n") +
  "🤖 <i>Downloaded via <a href=\"https://t.me/" + escapeHtml(botUsername) + "\">@" + escapeHtml(botUsername) + "</a></i>";

caption = balanceTelegramHtml(caption, true);

function sendMediaWithFallback(type, p) {
  try {
    if (type === "photo") {
      Api.sendPhoto(p);
    } else if (type === "video") {
      Api.sendVideo(p);
    } else if (type === "animation" || type === "gif") {
      Api.sendAnimation(p);
    } else if (type === "voice") {
      Api.sendVoice(p);
    } else if (type === "audio") {
      Api.sendAudio(p);
    } else {
      Api.sendDocument(p);
    }
  } catch (err) {
    try {
      var plainParams = {};
      for (var k in p) {
        if (p.hasOwnProperty(k)) plainParams[k] = p[k];
      }
      delete plainParams.parse_mode;
      if (plainParams.caption) {
        plainParams.caption = plainParams.caption.replace(/<[^>]+>/g, "");
      }
      if (type === "photo") {
        Api.sendPhoto(plainParams);
      } else if (type === "video") {
        Api.sendVideo(plainParams);
      } else if (type === "animation" || type === "gif") {
        Api.sendAnimation(plainParams);
      } else if (type === "voice") {
        Api.sendVoice(plainParams);
      } else if (type === "audio") {
        Api.sendAudio(plainParams);
      } else {
        Api.sendDocument(plainParams);
      }
    } catch (e2) {}
  }
}

if (targetFileType === "text") {
  var deliverText = (file && (file.textContent || file.caption)) ? (file.textContent || file.caption) : (targetFileName || "");
  try {
    Api.sendMessage({ chat_id: user.telegramid, text: deliverText, parse_mode: "HTML" });
  } catch (err) {
    Api.sendMessage({ chat_id: user.telegramid, text: deliverText.replace(/<[^>]+>/g, "") });
  }
} else if (targetFileType === "photo") {
  sendMediaWithFallback("photo", { chat_id: user.telegramid, photo: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "video") {
  sendMediaWithFallback("video", { chat_id: user.telegramid, video: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "animation" || targetFileType === "gif") {
  sendMediaWithFallback("animation", { chat_id: user.telegramid, animation: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "voice") {
  sendMediaWithFallback("voice", { chat_id: user.telegramid, voice: targetFileId, caption: caption, parse_mode: "HTML" });
} else if (targetFileType === "audio") {
  sendMediaWithFallback("audio", { chat_id: user.telegramid, audio: targetFileId, caption: caption, parse_mode: "HTML" });
} else {
  sendMediaWithFallback("document", { chat_id: user.telegramid, document: targetFileId, caption: caption, parse_mode: "HTML" });
}

// POST-DELIVERY TRACKING: Run AFTER file has been sent (no extra subcommand spawned)
var trafficKey = (file && (file.uniqueKey || file.fileUniqueId || file.file_unique_id)) ? (file.uniqueKey || file.fileUniqueId || file.file_unique_id) : targetId;
var uFirst = user.first_name || "";
var uLast = user.last_name || "";
var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";
var firstOnly = uFirst || uFull;

try {
  var isoNow = new Date().toISOString();
  var datePart = isoNow.slice(0, 10);
  var timePart = isoNow.slice(11, 19);
  var displayTime = datePart + " " + timePart;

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
