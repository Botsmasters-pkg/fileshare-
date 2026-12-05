/*CMD
  command: *
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

// 1. Live Join Request Capture (Private / Join Request Channels)
var joinReqObj = null;
if (request && request.chat_join_request) {
  joinReqObj = request.chat_join_request;
} else if (typeof tgUpdate !== "undefined" && tgUpdate && tgUpdate.chat_join_request) {
  joinReqObj = tgUpdate.chat_join_request;
} else if (
  request &&
  request.chat &&
  (request.user_chat_id || request.invite_link || request.from_user || (request.from && request.date)) &&
  !request.text &&
  !request.caption &&
  !request.message &&
  !request.new_chat_member &&
  !request.data &&
  !request.document &&
  !request.photo &&
  !request.video &&
  !request.audio &&
  !request.voice &&
  !request.animation &&
  !request.video_note
) {
  joinReqObj = request;
}

if (joinReqObj) {
  var chatObj = joinReqObj.chat;
  var fromObj = joinReqObj.from || joinReqObj.from_user;
  var cId = (chatObj && chatObj.id) ? chatObj.id.toString() : "";
  var uId = (fromObj && fromObj.id) ? fromObj.id.toString() : (joinReqObj.user_chat_id ? joinReqObj.user_chat_id.toString() : "");

  if (cId && uId) {
    var noPrefix = cId.replace(/^-100|^-/, "");
    Bot.setProperty("join_req_" + cId + "_" + uId, true, "boolean");
    Bot.setProperty("join_req_" + noPrefix + "_" + uId, true, "boolean");
    Bot.setProperty("join_req_-100" + noPrefix + "_" + uId, true, "boolean");
    if (chatObj.username) {
      var uName = chatObj.username.toLowerCase().replace("@", "");
      Bot.setProperty("join_req_@" + uName + "_" + uId, true, "boolean");
    }
    var pendingReqFile = Bot.getProperty("pending_file_" + uId, "");
    var pendingPrompt = Bot.getProperty("pending_prompt_msg_" + uId, "");
    if ((pendingReqFile && pendingReqFile !== "none") || pendingPrompt) {
      Bot.runCommand("/autoCheckJoin " + uId);
    }
  }
  return;
}

// 2. Live Chat Member Updates (Leave / Kick / Auto-Deliver on Join)
var cMember = null;
if (request && request.chat_member) {
  cMember = request.chat_member;
} else if (typeof tgUpdate !== "undefined" && tgUpdate && tgUpdate.chat_member) {
  cMember = tgUpdate.chat_member;
} else if (request && request.new_chat_member && request.chat) {
  cMember = request;
}

if (cMember) {
  var cChatId = (cMember.chat && cMember.chat.id) ? cMember.chat.id.toString() : "";
  var targetUser = (cMember.new_chat_member && cMember.new_chat_member.user) ? cMember.new_chat_member.user : (cMember.from || cMember.from_user);
  var uTargetId = (targetUser && targetUser.id) ? targetUser.id.toString() : "";
  var newStatus = (cMember.new_chat_member && cMember.new_chat_member.status) ? cMember.new_chat_member.status : "";

  if (uTargetId && cChatId && (newStatus === "left" || newStatus === "kicked")) {
    var noPrefix = cChatId.replace(/^-100|^-/, "");
    Bot.setProperty("join_req_" + cChatId + "_" + uTargetId, false, "boolean");
    Bot.setProperty("join_req_" + noPrefix + "_" + uTargetId, false, "boolean");
    Bot.setProperty("join_req_-100" + noPrefix + "_" + uTargetId, false, "boolean");
    Bot.setProperty("live_verified_" + uTargetId, "", "string");
    if (cMember.chat && cMember.chat.username) {
      var uName = cMember.chat.username.toLowerCase().replace("@", "");
      Bot.setProperty("join_req_@" + uName + "_" + uTargetId, false, "boolean");
    }
  } else if (uTargetId && cChatId && (!targetUser || !targetUser.is_bot)) {
    var isJoinedNow = (newStatus === "member" || newStatus === "administrator" || newStatus === "creator" || (newStatus === "restricted" && cMember.new_chat_member && cMember.new_chat_member.is_member));
    if (isJoinedNow) {
      var pendingAutoFile = Bot.getProperty("pending_file_" + uTargetId, "");
      var pendingAutoPrompt = Bot.getProperty("pending_prompt_msg_" + uTargetId, "");
      if ((pendingAutoFile && pendingAutoFile !== "none") || pendingAutoPrompt) {
        Bot.runCommand("/autoCheckJoin " + uTargetId);
      }
    }
  }
  return;
}

if (!user) return;

// Auto-detect real Telegram @username automatically if missing or unverified for current bot
var curBotId = (bot && bot.id) ? bot.id : 0;
var cachedUser = Bot.getProperty("bot_username");
if (!cachedUser || (curBotId && !Bot.getProperty("bot_username_verified_" + curBotId))) {
  if (bot && bot.username) {
    Bot.setProperty("bot_username", bot.username.replace("@", "").trim(), "string");
    if (curBotId) {
      Bot.setProperty("bb_bot_id", curBotId, "integer");
      Bot.setProperty("bot_username_verified_" + curBotId, true, "boolean");
    }
  } else {
    if (bot && bot.name && cachedUser === bot.name) {
      Bot.setProperty("bot_username", null);
    }
    try { Api.getMe({ on_result: "/onGetBotUsername" }); } catch (e) {}
  }
}

var isAdmin = (user.telegramid == 8710308658 || user.telegramid == "8710308658") || (user.telegramid == Bot.getProperty("admin_id")) || user.is_admin;
var adminState = Bot.getProperty("admin_state_" + user.telegramid, "");

var incomingText = "";
if (request && request.message && request.message.text) {
  incomingText = request.message.text.trim();
} else if (message) {
  incomingText = message.trim();
}

// Global Cancel check for admin states
if (incomingText === "❌ Cancel" || incomingText === "⬅️ Cancel" || incomingText === "Cancel" || incomingText.toLowerCase() === "cancel" || incomingText === "/cancel") {
  if (isAdmin && adminState) {
    var wasFcState = (adminState.indexOf("waiting_fc_") === 0);
    Bot.setProperty("admin_state_" + user.telegramid, "", "string");
    Bot.setProperty("temp_last_text_" + user.telegramid, "", "string");
    Bot.setProperty("temp_fc_id_" + user.telegramid, "", "string");
    Bot.setProperty("temp_fc_name_" + user.telegramid, "", "string");
    Bot.setProperty("temp_fc_link_" + user.telegramid, "", "string");
    Bot.setProperty("temp_fc_type_" + user.telegramid, "", "string");
    Bot.setProperty("temp_fc_remove_idx_" + user.telegramid, "", "string");
    Bot.sendMessage("❌ Operation cancelled.");
    Bot.runCommand(wasFcState ? "/adminForceChannel" : "/admin");
    return;
  }
}

// 3. Active Admin Input States
if (isAdmin && adminState) {
  Bot.setProperty("temp_last_text_" + user.telegramid, incomingText, "string");

  if (adminState === "waiting_fc_ref" || adminState === "waiting_fc_chatid" || adminState === "waiting_fc_public" || adminState === "waiting_fc_channel" || adminState === "waiting_fc_id") {
    Bot.runCommand("/fcSaveChannel " + incomingText);
    return;
  }
  if (adminState === "waiting_fc_type") {
    var tLow = incomingText.toLowerCase();
    if (tLow === "public" || tLow.indexOf("public") !== -1) {
      Bot.runCommand("/fcStepType public");
    } else if (tLow === "join request" || tLow === "request" || tLow.indexOf("request") !== -1) {
      Bot.runCommand("/fcStepType request");
    } else if (tLow === "private" || tLow.indexOf("private") !== -1) {
      Bot.runCommand("/fcStepType private");
    } else {
      Api.sendMessage({
        chat_id: user.telegramid,
        text: "⚠️ Please choose a Channel Type from the buttons below: <b>Public</b>, <b>Private</b>, or <b>Join Request</b>.",
        parse_mode: "HTML"
      });
    }
    return;
  }
  if (adminState === "waiting_fc_link") {
    Bot.runCommand("/fcSaveChannelLink " + incomingText);
    return;
  }
  if (adminState === "waiting_fc_multiple") {
    Bot.runCommand("/fcSaveMultiple " + incomingText);
    return;
  }
  if (adminState === "waiting_fc_remove_select") {
    if (incomingText === "🔙 Back" || incomingText === "⬅️ Back to Force Channels" || incomingText === "⬅️ Cancel & Back") {
      Bot.runCommand("/adminForceChannel");
      return;
    }
    Bot.runCommand("/fcRemovePrompt " + incomingText);
    return;
  }
  if (adminState === "waiting_fc_remove_confirm") {
    var rIdx = Bot.getProperty("temp_fc_remove_idx_" + user.telegramid, "");
    if (incomingText === "Confirm Remove" || incomingText.toLowerCase() === "confirm remove" || incomingText === "✅ Confirm Remove") {
      Bot.runCommand("/fcRemoveConfirm " + rIdx);
    } else {
      Bot.setProperty("admin_state_" + user.telegramid, "", "string");
      Bot.setProperty("temp_fc_remove_idx_" + user.telegramid, "", "string");
      Bot.sendMessage("❌ Removal cancelled.");
      Bot.runCommand("/adminForceChannel");
    }
    return;
  }
  if (adminState === "waiting_fc_toggle") {
    if (incomingText === "🔙 Back" || incomingText === "⬅️ Back to Force Channels" || incomingText === "⬅️ Cancel & Back") {
      Bot.runCommand("/adminForceChannel");
      return;
    }
    Bot.runCommand("/fcToggle " + incomingText);
    return;
  }
  if (adminState === "waiting_pc_single" || adminState === "waiting_pc_multiple") {
    Bot.runCommand("/pcSave " + incomingText);
    return;
  }
  if (adminState === "waiting_storage") {
    var storageInput = incomingText;
    if (request && request.message && request.message.forward_from_chat) {
      storageInput = request.message.forward_from_chat.id.toString();
    } else if (request && request.message && request.message.forward_origin && request.message.forward_origin.chat) {
      storageInput = request.message.forward_origin.chat.id.toString();
    }
    Bot.runCommand("/onSetStorage " + storageInput);
    return;
  }
  if (adminState === "waiting_welcome") {
    Bot.runCommand("/onSetWelcome " + incomingText);
    return;
  }
  if (adminState === "waiting_broadcast") {
    Bot.runCommand("/onBroadcast " + incomingText);
    return;
  }
  if (adminState === "waiting_support") {
    Bot.runCommand("/onSetSupport " + incomingText);
    return;
  }
}

// 4. Media Upload Handling (Strictly Admin Only)
var reqMsg = (request && request.message) ? request.message : request;
var hasMedia = !!(reqMsg && (reqMsg.document || (reqMsg.photo && reqMsg.photo.length > 0) || reqMsg.video || reqMsg.audio || reqMsg.voice || reqMsg.animation || reqMsg.video_note));
if (!hasMedia && request) {
  hasMedia = !!(request.document || (request.photo && request.photo.length > 0) || request.video || request.audio || request.voice || request.animation || request.video_note);
}

if (hasMedia) {
  if (!isAdmin) {
    Api.sendMessage({
      chat_id: user.telegramid,
      text: "🚫 <b>Access Denied:</b> Only administrators can upload files to this bot.\n\nNormal users can only download files using shared links.",
      parse_mode: "HTML"
    });
    return;
  }
  Bot.runCommand("📝 Upload Files");
  return;
}

// 5. Text & Keyboard Button Routing
if (incomingText) {
  var t = incomingText;
  var low = t.toLowerCase();

  // Check Membership button
  if (t === "🔄 Check Membership" || t === "🔄 I Have Joined - Check Membership" || low.indexOf("check membership") !== -1 || low.indexOf("have joined") !== -1) {
    var pFile = Bot.getProperty("pending_file_" + user.telegramid, "none");
    Bot.runCommand("/checkJoin " + pFile);
    return;
  }

  // Main Menu buttons (Admin Only except Support & /start)
  if (t === "📤 Upload File" || t === "📝 Upload Files" || low === "upload file" || low === "upload files" || t === "/upload") {
    if (!isAdmin) {
      Bot.sendMessage("🚫 <b>Access Denied:</b> Only administrators can upload files.", { parse_mode: "HTML" });
      return;
    }
    Bot.runCommand("📝 Upload Files");
    return;
  }

  if (t === "📂 My Files" || t === "🗂 My Files" || low === "my files" || low === "/myfiles") {
    if (!isAdmin) {
      Bot.sendMessage("🚫 <b>Access Denied:</b> Only administrators can manage files.", { parse_mode: "HTML" });
      return;
    }
    Bot.runCommand("🗂 My Files");
    return;
  }

  if (t === "📊 Traffic" || low === "traffic" || low === "/traffic") {
    if (!isAdmin) {
      Bot.sendMessage("🚫 <b>Access Denied:</b> Only administrators can view download traffic.", { parse_mode: "HTML" });
      return;
    }
    Bot.runCommand("/traffic");
    return;
  }

  if (t === "🆘 Support" || low === "support") {
    Bot.runCommand("🆘 Support");
    return;
  }

  if (t === "🛠 Admin Panel" || low === "admin panel" || low === "/admin") {
    Bot.runCommand("/admin");
    return;
  }

  // Admin Keyboard Shortcuts
  if (isAdmin) {
    if (t === "➕ Add Channel" || low === "add channel" || low === "/setforce") {
      Bot.runCommand("/fcAdd");
      return;
    }
    if (t === "➕ Add Multiple Channels" || low.indexOf("add multiple channels") !== -1) {
      Bot.runCommand("/fcAddMultiple");
      return;
    }
    if (t === "📋 List Channels" || t === "📄 View Channel List" || t === "📄 List Channels" || low.indexOf("view channel list") !== -1 || low.indexOf("list channel") !== -1) {
      Bot.runCommand("/fcList");
      return;
    }
    if (t === "🔁 Enable/Disable Channel" || low === "enable/disable channel" || low.indexOf("enable/disable") !== -1) {
      Bot.runCommand("/fcToggleMenu");
      return;
    }
    var chConfirmMatch = t.match(/Yes[,\s]+(?:Remove\s+Channel|Remove)\s+(\d+)/i);
    if (chConfirmMatch) {
      Bot.runCommand("/fcRemoveConfirm " + (parseInt(chConfirmMatch[1]) - 1));
      return;
    }
    var chRemoveMatch = t.match(/^[❌\s]*Remove\s+Channel\s+(\d+)/i);
    if (chRemoveMatch) {
      Bot.runCommand("/fcRemovePrompt " + (parseInt(chRemoveMatch[1]) - 1));
      return;
    }
    if (t === "🗑 Remove Channel" || t === "🗑️ Remove Channel" || t === "❌ Remove Channel" || low === "remove channel" || low === "/removechannel") {
      Bot.runCommand("/fcRemoveMenu");
      return;
    }
    if (t === "Public" || t === "📢 Public Channel" || low.indexOf("public channel") !== -1) {
      Bot.runCommand("/fcStepType public");
      return;
    }
    if (t === "Private" || t === "🔒 Private Channel" || low.indexOf("private channel") !== -1) {
      Bot.runCommand("/fcStepType private");
      return;
    }
    if (t === "Join Request" || t === "📩 Private Request Channel" || low.indexOf("request channel") !== -1) {
      Bot.runCommand("/fcStepType request");
      return;
    }
    if (t === "🗑️ Clear All Channels" || low.indexOf("clear all") !== -1) {
      Bot.runCommand("/clearForce");
      return;
    }
    if (t === "🔙 Back") {
      Bot.runCommand("/admin");
      return;
    }
    if (t === "⬅️ Cancel & Back" || t === "⬅️ Back to Force Channels" || low.indexOf("back to force") !== -1) {
      Bot.runCommand("/adminForceChannel");
      return;
    }
    if (t === "⚙️ Set New Storage Channel" || low.indexOf("set new storage") !== -1 || low === "/setstorage" || low === "/setnewstorage") {
      Bot.runCommand("/setNewStorage");
      return;
    }
    if (t === "🔄 Restore Default Storage" || low.indexOf("restore default") !== -1 || low === "/resetstoragedefault") {
      Bot.runCommand("/resetStorageDefault");
      return;
    }
    if (t === "⬅️ Back to Admin Panel" || low.indexOf("back to admin") !== -1) {
      Bot.runCommand("/admin");
      return;
    }
    if (t === "⬅️ Back to Main Menu" || low.indexOf("back to main") !== -1) {
      Bot.runCommand("/showMenu");
      return;
    }
  }

  if (t === "/start") {
    Bot.runCommand("/start");
    return;
  }

  // Handle pasted shareable links directly in chat (e.g. https://t.me/MyBot?start=BQADAQAD...)
  var pastedLinkMatch = t.match(/https?:\/\/(?:t\.me|telegram\.me)\/[A-Za-z0-9_]+\?start=([A-Za-z0-9_-]+)/i);
  if (pastedLinkMatch && pastedLinkMatch[1]) {
    Bot.runCommand("/start " + pastedLinkMatch[1]);
    return;
  }

  if (!isAdmin) {
    Api.sendMessage({
      chat_id: user.telegramid,
      text: "ℹ️ <b>File Sharing Bot:</b>\n\nOnly the Admin can upload files and manage this bot.\n\nNormal users can only download files using direct sharing links.",
      parse_mode: "HTML",
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  // Admin sent a text post: upload & generate sharing link
  Bot.runCommand("📝 Upload Files");
  return;
}
