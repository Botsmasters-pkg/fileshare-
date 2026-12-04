/*CMD
  command: /onPromptSent
  help: 
  need_reply: false
  auto_retry_time: 
  folder: 
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

var targetUid = (params || "").trim();
if (!targetUid && user) {
  targetUid = user.telegramid.toString();
}
if (targetUid && options && options.result && options.result.message_id) {
  Bot.setProperty("pending_prompt_msg_" + targetUid, options.result.message_id.toString(), "string");
}
