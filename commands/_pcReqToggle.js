/*CMD
  command: /pcReqToggle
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

var current = Bot.getProperty("require_post_channels_join");
var nextVal = (current === false) ? true : false;
Bot.setProperty("require_post_channels_join", nextVal, "boolean");

if (request && request.id) {
  try {
    Api.answerCallbackQuery({
      callback_query_id: request.id,
      text: "Require Post Channel Join: " + (nextVal ? "ON" : "OFF")
    });
  } catch (e) {}
}

Bot.runCommand("/adminPostChannels");
