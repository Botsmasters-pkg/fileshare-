/*CMD
  command: /downloadBatch
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

if (!params) return;

var isAdmin = (user && ((user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin));
if (!isAdmin && user) {
  var forceChannels = Bot.getProperty("forceChannels", []);
  var nowTime = Date.now();
  var activeChannels = [];
  for (var fc = 0; fc < forceChannels.length; fc++) {
    var fch = forceChannels[fc];
    if (fch.enabled === false) continue;
    if (!fch.id || fch.id.indexOf("/fc") !== -1 || (fch.link && fch.link.indexOf("/fc") !== -1)) continue;
    if (!fch.expired && (fch.expiryTime <= 0 || nowTime < fch.expiryTime)) {
      activeChannels.push(fch);
    }
  }
  if (activeChannels.length > 0) {
    var token = Bot.getProperty("live_verified_" + user.telegramid);
    var isRecentlyVerified = (options && options.verified === true) || (token === "verified");
    if (!isRecentlyVerified) {
      Api.sendMessage({
        chat_id: user.telegramid,
        text: "⚠️ <b>Membership Verification Required</b>\n<code>———————————————————————</code>\n\nPlease open the shared link to verify your channel membership before downloading.",
        parse_mode: "HTML"
      });
      return;
    }
    // Consume one-time live verification token
    Bot.setProperty("live_verified_" + user.telegramid, "", "string");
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

var batchId = params.trim();
var batchObj = Bot.getProperty("batch_" + batchId);

var chatId = (typeof chat !== "undefined" && chat && chat.chatid) ? chat.chatid : user.telegramid;

if (!batchObj || !batchObj.fileIds || batchObj.fileIds.length === 0) {
  Api.sendMessage({
    chat_id: chatId,
    text: "⚠️ <b>Batch link not found or expired.</b>",
    parse_mode: "HTML"
  });
  return;
}

// User Full Name & Username Auto-Detection
var uFirst = user.first_name || "";
var uLast = user.last_name || "";
var uFull = (uFirst + (uLast ? (" " + uLast) : "")).trim() || "User";

// Track unique download traffic for batch safely (concurrency-safe)
try {
  var bTraffic = Bot.getProperty("traffic_" + batchId, { count: 0, downloaders: [] });
  if (!bTraffic || typeof bTraffic !== "object") { bTraffic = { count: 0, downloaders: [] }; }
  bTraffic.downloaders = bTraffic.downloaders || [];

  var cleanBDownloaders = [];
  var seenBIds = {};
  var alreadyDownloadedBatch = false;
  var now = new Date().toISOString().slice(0, 19).replace("T", " ");

  for (var bk = 0; bk < bTraffic.downloaders.length; bk++) {
    var bEntry = bTraffic.downloaders[bk];
    if (bEntry && bEntry.id) {
      if (!seenBIds[bEntry.id]) {
        seenBIds[bEntry.id] = true;
        if (bEntry.id == user.telegramid) {
          alreadyDownloadedBatch = true;
          bEntry.date = now;
          bEntry.name = uFull;
          bEntry.username = user.username || "";
        }
        cleanBDownloaders.push(bEntry);
      }
    }
  }
  bTraffic.downloaders = cleanBDownloaders;

  if (!alreadyDownloadedBatch) {
    bTraffic.downloaders.push({
      id: user.telegramid,
      name: uFull,
      username: user.username || "",
      date: now
    });
  }
  if (bTraffic.downloaders.length > 50) {
    bTraffic.downloaders = bTraffic.downloaders.slice(-50);
  }
  bTraffic.count = bTraffic.downloaders.length;

  Bot.setProperty("traffic_" + batchId, bTraffic, "json");

  // Increment global download count
  var totalD = (Bot.getProperty("total_downloads_count", 0) || 0) + batchObj.fileIds.length;
  Bot.setProperty("total_downloads_count", totalD, "integer");
} catch (bLogErr) {}

var botUsername = (Bot.getProperty("bot_username") || (bot && bot.name) || "bot").replace("@", "");

var capHeader = (batchObj.caption && batchObj.caption.trim().length > 0) ?
  ("📝 <b>" + batchObj.caption.trim() + "</b>\n\n") : "";

// Send banner
Api.sendMessage({
  chat_id: chatId,
  text: "📦 <b>Sending Batch Files (Total: " + batchObj.fileIds.length + ")</b>\n" +
    "<code>———————————————————————</code>\n" +
    capHeader +
    "<i>Please wait while all files are being delivered to your chat...</i>",
  parse_mode: "HTML"
});

// Send each file in the batch
for (var i = 0; i < batchObj.fileIds.length; i++) {
  var fKey = batchObj.fileIds[i];
  var file = Bot.getProperty("file_" + fKey);
  if (!file) continue;

  var targetFileId = file.fileId || file.file_id || fKey;
  var targetFileName = file.fileName || file.file_name || ("File " + (i + 1));
  var targetFileType = file.fileType || "document";

  var rawFileCap = (file.caption && file.caption.trim() !== "") ? file.caption.trim() : "";
  var cleanCaption = balanceTelegramHtml(rawFileCap, true);

  var caption = "";
  if (cleanCaption) {
    caption += cleanCaption + "\n\n<code>———————————————————————</code>\n";
  }
  caption += "📦 <b>Name:</b> <code>" + escapeHtml(targetFileName) + "</code> (" + (i + 1) + "/" + batchObj.fileIds.length + ")\n" +
    (file.fileSize ? ("📊 <b>Size:</b> " + escapeHtml(file.fileSize) + "\n\n") : "\n") +
    "🤖 <i>Downloaded via <a href=\"https://t.me/" + escapeHtml(botUsername) + "\">@" + escapeHtml(botUsername) + "</a></i>";

  caption = balanceTelegramHtml(caption, true);

  try {
    if (targetFileType === "text") {
      var deliverText = (file.textContent || file.caption || file.fileName || "");
      Api.sendMessage({ chat_id: user.telegramid, text: deliverText, parse_mode: "HTML" });
    } else if (targetFileType === "photo") {
      Api.sendPhoto({ chat_id: user.telegramid, photo: targetFileId, caption: caption, parse_mode: "HTML" });
    } else if (targetFileType === "video") {
      Api.sendVideo({ chat_id: user.telegramid, video: targetFileId, caption: caption, parse_mode: "HTML" });
    } else if (targetFileType === "animation" || targetFileType === "gif") {
      Api.sendAnimation({ chat_id: user.telegramid, animation: targetFileId, caption: caption, parse_mode: "HTML" });
    } else if (targetFileType === "voice") {
      Api.sendVoice({ chat_id: user.telegramid, voice: targetFileId, caption: caption, parse_mode: "HTML" });
    } else if (targetFileType === "audio") {
      Api.sendAudio({ chat_id: user.telegramid, audio: targetFileId, caption: caption, parse_mode: "HTML" });
    } else {
      Api.sendDocument({ chat_id: user.telegramid, document: targetFileId, caption: caption, parse_mode: "HTML" });
    }
  } catch (err) {
    try {
      if (targetFileType === "text") {
        var plainDeliver = (file.textContent || file.caption || file.fileName || "").replace(/<[^>]+>/g, "");
        Api.sendMessage({ chat_id: user.telegramid, text: plainDeliver });
      } else {
        var plainCaption = caption.replace(/<[^>]+>/g, "");
        if (targetFileType === "photo") {
          Api.sendPhoto({ chat_id: user.telegramid, photo: targetFileId, caption: plainCaption });
        } else if (targetFileType === "video") {
          Api.sendVideo({ chat_id: user.telegramid, video: targetFileId, caption: plainCaption });
        } else if (targetFileType === "animation" || targetFileType === "gif") {
          Api.sendAnimation({ chat_id: user.telegramid, animation: targetFileId, caption: plainCaption });
        } else if (targetFileType === "voice") {
          Api.sendVoice({ chat_id: user.telegramid, voice: targetFileId, caption: plainCaption });
        } else if (targetFileType === "audio") {
          Api.sendAudio({ chat_id: user.telegramid, audio: targetFileId, caption: plainCaption });
        } else {
          Api.sendDocument({ chat_id: user.telegramid, document: targetFileId, caption: plainCaption });
        }
      }
    } catch (err2) {}
  }
}

Api.sendMessage({
  chat_id: chatId,
  text: "✅ <b>All " + batchObj.fileIds.length + " files from batch delivered successfully!</b>",
  parse_mode: "HTML"
});
