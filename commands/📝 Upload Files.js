/*CMD
  command: 📝 Upload Files
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 📤 upload file, upload file, /upload
  group: 
CMD*/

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

function formatCaptionWithLinks(text, entities) {
  if (!text) return "";

  if (entities && Array.isArray(entities) && entities.length > 0) {
    var tagMap = {
      "bold": ["<b>", "</b>"],
      "italic": ["<i>", "</i>"],
      "code": ["<code>", "</code>"],
      "pre": ["<pre>", "</pre>"],
      "underline": ["<u>", "</u>"],
      "strikethrough": ["<s>", "</s>"],
      "spoiler": ["<tg-spoiler>", "</tg-spoiler>"]
    };

    var events = [];
    for (var i = 0; i < entities.length; i++) {
      var ent = entities[i];
      var openTag = "";
      var closeTag = "";

      if (tagMap[ent.type]) {
        openTag = tagMap[ent.type][0];
        closeTag = tagMap[ent.type][1];
      } else if (ent.type === "text_link" && ent.url) {
        openTag = '<a href="' + ent.url.replace(/"/g, '&quot;') + '">';
        closeTag = "</a>";
      } else if (ent.type === "text_mention" && ent.user) {
        openTag = '<a href="tg://user?id=' + ent.user.id + '">';
        closeTag = "</a>";
      }

      if (openTag && closeTag) {
        var start = ent.offset;
        var len = ent.length;
        events.push({
          id: i,
          start: start,
          end: start + len,
          len: len,
          open: openTag,
          close: closeTag
        });
      }
    }

    if (events.length > 0) {
      var points = [0, text.length];
      for (var p = 0; p < events.length; p++) {
        points.push(events[p].start);
        points.push(events[p].end);
      }
      points.sort(function(a, b) { return a - b; });
      var uniquePoints = [];
      for (var u = 0; u < points.length; u++) {
        if (u === 0 || points[u] !== points[u - 1]) {
          uniquePoints.push(points[u]);
        }
      }

      var res = "";
      var stack = [];

      for (var s = 0; s < uniquePoints.length - 1; s++) {
        var pStart = uniquePoints[s];
        var pEnd = uniquePoints[s + 1];
        if (pStart >= text.length) break;

        var activeCovering = [];
        for (var e = 0; e < events.length; e++) {
          if (events[e].start <= pStart && events[e].end >= pEnd) {
            activeCovering.push(events[e]);
          }
        }
        activeCovering.sort(function(a, b) {
          if (a.len !== b.len) return b.len - a.len;
          return a.id - b.id;
        });

        var matchLen = 0;
        while (matchLen < stack.length && matchLen < activeCovering.length && stack[matchLen].id === activeCovering[matchLen].id) {
          matchLen++;
        }

        while (stack.length > matchLen) {
          res += stack.pop().close;
        }

        while (stack.length < activeCovering.length) {
          var op = activeCovering[stack.length];
          res += op.open;
          stack.push(op);
        }

        res += escapeHtml(text.slice(pStart, pEnd));
      }

      while (stack.length > 0) {
        res += stack.pop().close;
      }

      return balanceTelegramHtml(res, true);
    }
  }

  // 2. Process Markdown hyperlinks like [text](https://example.com)
  if (/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/.test(text)) {
    var lastIdx = 0;
    var regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    var match;
    var res = "";
    while ((match = regex.exec(text)) !== null) {
      res += escapeHtml(text.slice(lastIdx, match.index));
      res += '<a href="' + match[2].replace(/"/g, '&quot;') + '">' + escapeHtml(match[1]) + '</a>';
      lastIdx = regex.lastIndex;
    }
    res += escapeHtml(text.slice(lastIdx));
    return balanceTelegramHtml(res, true);
  }

  // 3. Raw HTML with anchor tag
  if (/<a\s+href=["'][^"']+["']>.*?<\/a>/i.test(text)) {
    return balanceTelegramHtml(text, true);
  }

  return escapeHtml(text);
}

var reqMsg = (request && request.message) ? request.message : request;

var reqDoc = (reqMsg && reqMsg.document) || (request && request.document);
var reqPhoto = (reqMsg && reqMsg.photo) || (request && request.photo);
var reqVideo = (reqMsg && reqMsg.video) || (request && request.video);
var reqAudio = (reqMsg && reqMsg.audio) || (request && request.audio);
var reqVoice = (reqMsg && reqMsg.voice) || (request && request.voice);
var reqAnim = (reqMsg && reqMsg.animation) || (request && request.animation);
var reqVideoNote = (reqMsg && reqMsg.video_note) || (request && request.video_note);

var hasMedia = !!(reqDoc || (reqPhoto && reqPhoto.length > 0) || reqVideo || reqAudio || reqVoice || reqAnim || reqVideoNote);

var rawText = (reqMsg && reqMsg.text) || (request && request.text) || (message && message.trim() ? message.trim() : "");
var isUploadCommand = (rawText === "📝 Upload Files" || rawText === "📤 Upload File" || rawText === "📄 Single Upload" || rawText === "/upload" || rawText === "/single");
var hasText = (!hasMedia && rawText && !isUploadCommand && rawText.length > 0);

var targetChat = user.telegramid;

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
if (!isAdmin) {
  Api.sendMessage({
    chat_id: targetChat,
    text: "🚫 <b>Access Denied:</b> Only administrators can upload files to this bot.",
    parse_mode: "HTML"
  });
  return;
}

if (!hasMedia && !hasText) {
  var promptMsg = "📤 <b>Upload File (Admin Mode)</b>\n" +
    "<code>———————————————————————</code>\n\n" +
    "Send any <b>Photo, Video, Document, Audio, Voice, GIF, or Text</b> here (or forward from a channel).\n\n" +
    "💡 <i>Each file immediately gets a permanent Unique Sharing Link and auto-posts to enabled Post Channels!</i>";

  if (request && request.data && request.message) {
    try {
      Api.editMessageText({
        message_id: request.message.message_id,
        text: promptMsg,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: [[{ text: "⬅️ Back to Admin Panel", callback_data: "/admin", style: "primary" }]] }
      });
      return;
    } catch (e) {}
  }
  Api.sendMessage({
    chat_id: targetChat,
    text: promptMsg,
    parse_mode: "HTML"
  });
  return;
}

// Media or Text arrived! Extract details safely
var fileId = "";
var uniqueId = "";
var fileName = "File";
var fileSize = "N/A";
var fileType = "document";
var mimeType = "application/octet-stream";

// Extract caption/text and entities preserving embedded hyperlinks (text_link)
var rawCaption = hasText ? rawText : ((reqMsg && reqMsg.caption) || (request && request.caption) || "");
var captionEntities = hasText ? ((reqMsg && reqMsg.entities) || (request && request.entities) || []) : ((reqMsg && reqMsg.caption_entities) || (request && request.caption_entities) || []);
var incomingCaption = formatCaptionWithLinks(rawCaption, captionEntities);

if (hasText) {
  var cleanFirstLine = rawText.split("\n")[0].trim().replace(/[<>:"/\\|?*]/g, "");
  if (!cleanFirstLine) cleanFirstLine = "Text Post";
  if (cleanFirstLine.length > 35) cleanFirstLine = cleanFirstLine.slice(0, 35) + "...";

  fileName = cleanFirstLine;
  fileSize = rawText.length + " chars";
  fileType = "text";
  mimeType = "text/plain";
} else if (reqDoc) {
  fileId = reqDoc.file_id;
  uniqueId = reqDoc.file_unique_id;
  fileName = reqDoc.file_name || "Document";
  fileSize = reqDoc.file_size ? (Math.round(reqDoc.file_size / 1024) + " KB") : "N/A";
  fileType = "document";
  mimeType = reqDoc.mime_type || "application/octet-stream";
} else if (reqPhoto && reqPhoto.length > 0) {
  var p = reqPhoto[reqPhoto.length - 1];
  fileId = p.file_id;
  uniqueId = p.file_unique_id;
  fileName = "Photo_" + uniqueId.slice(0, 8) + ".jpg";
  fileSize = p.file_size ? (Math.round(p.file_size / 1024) + " KB") : "N/A";
  fileType = "photo";
  mimeType = "image/jpeg";
} else if (reqVideo) {
  fileId = reqVideo.file_id;
  uniqueId = reqVideo.file_unique_id;
  fileName = reqVideo.file_name || ("Video_" + uniqueId.slice(0, 8) + ".mp4");
  fileSize = reqVideo.file_size ? (Math.round(reqVideo.file_size / 1024) + " KB") : "N/A";
  fileType = "video";
  mimeType = reqVideo.mime_type || "video/mp4";
} else if (reqAudio) {
  fileId = reqAudio.file_id;
  uniqueId = reqAudio.file_unique_id;
  fileName = reqAudio.file_name || reqAudio.title || ("Audio_" + uniqueId.slice(0, 8) + ".mp3");
  fileSize = reqAudio.file_size ? (Math.round(reqAudio.file_size / 1024) + " KB") : "N/A";
  fileType = "audio";
  mimeType = reqAudio.mime_type || "audio/mpeg";
} else if (reqVoice) {
  fileId = reqVoice.file_id;
  uniqueId = reqVoice.file_unique_id;
  fileName = "Voice_" + uniqueId.slice(0, 8) + ".ogg";
  fileSize = reqVoice.file_size ? (Math.round(reqVoice.file_size / 1024) + " KB") : "N/A";
  fileType = "voice";
  mimeType = "audio/ogg";
} else if (reqAnim) {
  fileId = reqAnim.file_id;
  uniqueId = reqAnim.file_unique_id;
  fileName = reqAnim.file_name || ("Animation_" + uniqueId.slice(0, 8) + ".mp4");
  fileSize = reqAnim.file_size ? (Math.round(reqAnim.file_size / 1024) + " KB") : "N/A";
  fileType = "animation";
  mimeType = reqAnim.mime_type || "video/mp4";
} else if (reqVideoNote) {
  fileId = reqVideoNote.file_id;
  uniqueId = reqVideoNote.file_unique_id;
  fileName = "VideoNote_" + uniqueId.slice(0, 8) + ".mp4";
  fileSize = reqVideoNote.file_size ? (Math.round(reqVideoNote.file_size / 1024) + " KB") : "N/A";
  fileType = "video";
  mimeType = "video/mp4";
} else {
  Api.sendMessage({
    chat_id: targetChat,
    text: "⚠️ <b>Please send a valid file, photo, video, or audio to upload!</b>",
    parse_mode: "HTML"
  });
  return;
}

// Auto-title media from first line of caption if default photo/video title
if (incomingCaption && (fileName.indexOf("Video_") === 0 || fileName.indexOf("Photo_") === 0)) {
  var firstLine = incomingCaption.split("\n")[0].trim().replace(/[<>:"/\\|?*]/g, "");
  if (firstLine.length > 0) {
    var ext = fileType === "video" ? ".mp4" : ".jpg";
    fileName = (firstLine.length > 45 ? firstLine.slice(0, 45) : firstLine) + ext;
  }
}

// Helper to generate unique 24-character ID
function genUniqueKey() {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  var res = "BQADAQAD";
  for (var i = 0; i < 24; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

var genFileId = genUniqueKey();
while (Bot.getProperty("file_" + genFileId)) {
  genFileId = genUniqueKey();
}

if (fileType === "text") {
  fileId = genFileId;
  uniqueId = genFileId;
}

var botUsername = (Bot.getProperty("bot_username") || (bot && bot.name) || "bot").replace("@", "");
var uniqueLink = "https://t.me/" + botUsername + "?start=" + genFileId;

// Storage Channel Config
var storageChannelId = Bot.getProperty("storageChannel", "-1004304151228");
if (!storageChannelId || storageChannelId === "@https:" || storageChannelId.indexOf("https:") !== -1) {
  storageChannelId = "-1004304151228";
}

// Backup to Storage Channel
try {
  var backupCaption = "📦 <b>New File Backup</b>\n" +
    "<code>———————————————————————</code>\n" +
    "📁 <b>Name:</b> <code>" + escapeHtml(fileName) + "</code>\n" +
    "📊 <b>Size:</b> <code>" + escapeHtml(fileSize) + "</code>\n" +
    "🏷️ <b>Type:</b> <code>" + escapeHtml(fileType.toUpperCase()) + "</code>\n" +
    (incomingCaption ? ("📝 <b>Caption:</b> " + escapeHtml(incomingCaption.replace(/<[^>]+>/g, "").slice(0, 200)) + "\n") : "") +
    "👤 <b>Uploaded by:</b> <code>#" + user.telegramid + "</code> (@" + escapeHtml(user.username || "None") + ")\n" +
    "🔗 <b>Link:</b> " + escapeHtml(uniqueLink);

  if (fileType === "text") {
    Api.sendMessage({
      chat_id: storageChannelId,
      text: backupCaption + "\n\n📄 <b>Text Message:</b>\n" + incomingCaption,
      parse_mode: "HTML"
    });
  } else if (fileType === "photo") {
    Api.sendPhoto({ chat_id: storageChannelId, photo: fileId, caption: backupCaption, parse_mode: "HTML" });
  } else if (fileType === "video") {
    Api.sendVideo({ chat_id: storageChannelId, video: fileId, caption: backupCaption, parse_mode: "HTML" });
  } else if (fileType === "animation") {
    Api.sendAnimation({ chat_id: storageChannelId, animation: fileId, caption: backupCaption, parse_mode: "HTML" });
  } else if (fileType === "audio" || fileType === "voice") {
    Api.sendAudio({ chat_id: storageChannelId, audio: fileId, caption: backupCaption, parse_mode: "HTML" });
  } else {
    Api.sendDocument({ chat_id: storageChannelId, document: fileId, caption: backupCaption, parse_mode: "HTML" });
  }
} catch (err) {}

// Build standard file record
var fileRecord = {
  fileId: fileId,
  file_id: fileId,
  fileUniqueId: genFileId,
  file_unique_id: genFileId,
  telegramUniqueId: uniqueId,
  uniqueKey: genFileId,
  fileName: fileName,
  file_name: fileName,
  fileSize: fileSize,
  file_size: fileSize,
  fileType: fileType,
  mimeType: mimeType,
  caption: incomingCaption ? incomingCaption.trim() : "",
  textContent: incomingCaption ? incomingCaption.trim() : "",
  rawText: (typeof rawText !== "undefined" ? rawText : ""),
  userId: user.telegramid,
  ownerName: ((user.first_name || "") + " " + (user.last_name || "")).trim() || "User",
  ownerUsername: user.username || "",
  status: "successful",
  timestamp: new Date().toISOString(),
  uniqueLink: uniqueLink
};

// Save to Database
Bot.setProperty("file_" + genFileId, fileRecord, "json");
Bot.setProperty("file_" + fileId, fileRecord, "json");
Bot.setProperty("file_" + uniqueId, fileRecord, "json");
Bot.setProperty(user.telegramid + "" + genFileId, fileRecord, "json");

// Save to userFiles (capped at 100)
var uFiles = Bot.getProperty("userFiles_" + user.telegramid, []);
if (!Array.isArray(uFiles)) uFiles = [];
uFiles.unshift(fileRecord);
if (uFiles.length > 100) uFiles = uFiles.slice(0, 100);
Bot.setProperty("userFiles_" + user.telegramid, uFiles, "json");

// Save to global uploads list for admin stats and export
var allUploads = Bot.getProperty("uploads", []);
if (!Array.isArray(allUploads)) allUploads = [];
allUploads.unshift(fileRecord);
if (allUploads.length > 500) allUploads = allUploads.slice(0, 500);
Bot.setProperty("uploads", allUploads, "json");

// Update total counters
var totUp = (Bot.getProperty("total_uploads_count", 0) || 0) + 1;
Bot.setProperty("total_uploads_count", totUp, "integer");
var totSucc = (Bot.getProperty("total_successful_uploads", 0) || 0) + 1;
Bot.setProperty("total_successful_uploads", totSucc, "integer");

// Auto-post to Enabled Post Channels (error-isolated per channel)
var postSummary = "";
var isAutoPost = (Bot.getProperty("auto_post_enabled") !== false);
if (isAutoPost) {
  var postChannels = Bot.getProperty("postChannels", []);
  if (Array.isArray(postChannels) && postChannels.length > 0) {
    var enabledPC = [];
    for (var pIdx = 0; pIdx < postChannels.length; pIdx++) {
      if (postChannels[pIdx] && postChannels[pIdx].enabled !== false && postChannels[pIdx].id) {
        enabledPC.push(postChannels[pIdx]);
      }
    }
    if (enabledPC.length > 0) {
      var pcCapSnippet = (fileRecord.caption && fileRecord.caption.length > 0) ? ("\n\n📝 " + fileRecord.caption.slice(0, 300)) : "";
      var pcText = "📁 <b>" + escapeHtml(fileRecord.fileName) + "</b>\n" +
        "<code>———————————————————————</code>\n" +
        "🏷️ <b>Type:</b> <code>" + escapeHtml(fileRecord.fileType.toUpperCase()) + "</code> | 📊 <b>Size:</b> <code>" + escapeHtml(fileRecord.fileSize) + "</code>" +
        pcCapSnippet + "\n\n" +
        "🔗 <b>Download Link:</b>\n<code>" + escapeHtml(uniqueLink) + "</code>";
      var pcMarkup = {
        inline_keyboard: [[{ text: "📥 Download File", url: uniqueLink, style: "primary" }]]
      };
      var pcSent = 0;
      for (var cIdx = 0; cIdx < enabledPC.length; cIdx++) {
        try {
          Api.sendMessage({
            chat_id: enabledPC[cIdx].id,
            text: pcText,
            parse_mode: "HTML",
            reply_markup: pcMarkup
          });
          pcSent++;
        } catch (errPc) {
          try {
            Api.sendMessage({
              chat_id: enabledPC[cIdx].id,
              text: pcText.replace(/<[^>]+>/g, ""),
              reply_markup: pcMarkup
            });
            pcSent++;
          } catch (errPc2) {}
        }
      }
      postSummary = "📡 <b>Post Channels:</b> Posted to <b>" + pcSent + "/" + enabledPC.length + "</b> channels\n";
    }
  }
}

var cleanCaption = balanceTelegramHtml(fileRecord.caption, false);
var captionDisplay = "";
if (fileType === "text") {
  var pText = cleanCaption.length > 250 ? (cleanCaption.slice(0, 250) + "...") : cleanCaption;
  captionDisplay = "📝 <b>Content Preview:</b>\n<blockquote>" + pText + "</blockquote>\n\n";
} else if (cleanCaption && cleanCaption.length > 0) {
  captionDisplay = "📝 <b>Caption:</b>\n" + cleanCaption + "\n\n";
}

var cardMsg = "✅ <b>" + (fileType === "text" ? "Text Post" : "File") + " Uploaded Successfully!</b>\n" +
  "<code>———————————————————————</code>\n" +
  "📦 <b>Name:</b> <code>" + escapeHtml(fileRecord.fileName) + "</code>\n" +
  "📊 <b>Size:</b> <code>" + escapeHtml(fileRecord.fileSize) + "</code>\n" +
  "🏷️ <b>Type:</b> <code>" + escapeHtml(fileRecord.fileType.toUpperCase()) + "</code>\n" +
  "📅 <b>Uploaded At:</b> <i>" + fileRecord.timestamp.slice(0, 19).replace('T', ' ') + "</i>\n" +
  postSummary + "\n" +
  captionDisplay +
  "🔗 <b>Unique Sharing Link:</b>\n" +
  "<code>" + escapeHtml(uniqueLink) + "</code>";

var cardButtons = [
  [
    { text: "📋 Copy Sharing Link", callback_data: "/shareFile " + genFileId, style: "primary" },
    { text: "📄 View File Details", callback_data: "/fileinfo " + genFileId, style: "primary" }
  ],
  [
    { text: "📊 Download History", callback_data: "/fileTraffic " + genFileId, style: "primary" },
    { text: "📡 Post to Channels", callback_data: "/postToChannels " + genFileId, style: "primary" }
  ],
  [
    { text: "❌ Delete File", callback_data: "/deleteFile " + genFileId, style: "primary" },
    { text: "📂 My Files", callback_data: "/myfiles 1", style: "primary" }
  ]
];

Api.sendMessage({
  chat_id: targetChat,
  text: cardMsg,
  parse_mode: "HTML",
  reply_markup: { inline_keyboard: cardButtons }
});
