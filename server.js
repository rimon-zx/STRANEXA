// =========================================
// STRANEXA V8
// Backend + Reply + Delete + Voice
// =========================================

const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
    maxHttpBufferSize: 5 * 1024 * 1024
});

const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "index.html")
    );
});


// =========================================
// USERS
// =========================================

const waitingUsers = new Set();

const partners = new Map();

const chatMessages = new Map();


// =========================================
// ONLINE COUNT
// =========================================

function updateOnlineCount() {

    io.emit(
        "onlineCount",
        io.engine.clientsCount
    );

}


// =========================================
// FIND STRANGER
// =========================================

function findStranger(socket) {

    if (partners.has(socket.id)) return;

    waitingUsers.delete(socket.id);

    let strangerId = null;

    for (const id of waitingUsers) {

        if (
            id !== socket.id &&
            io.sockets.sockets.has(id) &&
            !partners.has(id)
        ) {

            strangerId = id;

            break;

        }

        waitingUsers.delete(id);

    }

    if (!strangerId) {

        waitingUsers.add(socket.id);

        socket.emit("waiting");

        return;

    }

    waitingUsers.delete(strangerId);

    const stranger =
        io.sockets.sockets.get(strangerId);

    if (!stranger) {

        waitingUsers.add(socket.id);

        socket.emit("waiting");

        return;

    }

    partners.set(
        socket.id,
        strangerId
    );

    partners.set(
        strangerId,
        socket.id
    );

    const room = {

        ids: new Set(),

        reactions: new Map(),

        // NEW: Message information
        messages: new Map()

    };

    chatMessages.set(
        socket.id,
        room
    );

    chatMessages.set(
        strangerId,
        room
    );

    socket.emit("strangerFound");

    stranger.emit("strangerFound");

}


// =========================================
// LEAVE CHAT
// =========================================

function leaveChat(socket) {

    waitingUsers.delete(socket.id);

    const partnerId =
        partners.get(socket.id);

    if (!partnerId) return;

    partners.delete(socket.id);

    partners.delete(partnerId);

    chatMessages.delete(socket.id);

    chatMessages.delete(partnerId);

    io.to(partnerId).emit("strangerLeft");

}


// =========================================
// SOCKET CONNECTION
// =========================================

io.on("connection", (socket) => {

    console.log(
        "User connected:",
        socket.id
    );

    updateOnlineCount();


    // =====================================
    // FIND STRANGER
    // =====================================

    socket.on("findStranger", () => {

        findStranger(socket);

    });


    // =====================================
    // SEND TEXT MESSAGE + REPLY
    // =====================================

    socket.on("sendMessage", (message) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        if (
            !partnerId ||
            !room ||
            !message ||
            typeof message.id !== "string" ||
            !message.id ||
            message.id.length > 150 ||
            typeof message.text !== "string" ||
            room.ids.has(message.id)
        ) return;

        const text =
            message.text.trim();

        if (!text) return;


        // =================================
        // REPLY MESSAGE
        // =================================

        let reply = null;

        if (
            message.reply &&
            typeof message.reply.id === "string"
        ) {

            const original =
                room.messages.get(message.reply.id);

            if (
                original &&
                !original.deleted
            ) {

                reply = {

                    id: message.reply.id,

                    text: original.type === "voice"
                        ? "Voice message"
                        : original.text,

                    type: original.type

                };

            }

        }


        // =================================
        // REGISTER MESSAGE
        // =================================

        room.ids.add(message.id);

        room.messages.set(message.id, {

            owner: socket.id,

            text: text,

            type: "text",

            deleted: false

        });


        // Message sent status

        socket.emit("messageStatus", {

            id: message.id,

            status: "sent"

        });


        // Send to stranger

        io.to(partnerId).emit(
            "receiveMessage",
            {

                id: message.id,

                text: text,

                reply: reply

            }
        );

    });


    // =====================================
    // SEND VOICE MESSAGE
    // =====================================

    socket.on("sendVoice", (voice) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        const allowedTypes = [

            "audio/webm",

            "audio/ogg",

            "audio/mp4",

            "audio/wav"

        ];

        if (
            !partnerId ||
            !room ||
            !voice ||
            typeof voice.id !== "string" ||
            !voice.id ||
            voice.id.length > 150 ||
            room.ids.has(voice.id) ||
            !Buffer.isBuffer(voice.audio) ||
            typeof voice.duration !== "number" ||
            !Number.isFinite(voice.duration) ||
            voice.duration <= 0 ||
            voice.duration > 60 ||
            typeof voice.mimeType !== "string" ||
            !allowedTypes.includes(
                voice.mimeType.split(";")[0].toLowerCase()
            ) ||
            voice.audio.length === 0 ||
            voice.audio.length > 5 * 1024 * 1024
        ) {

            socket.emit("voiceError", {

                id: voice?.id,

                message: "Unable to send voice message."

            });

            return;

        }


        // Register voice message

        room.ids.add(voice.id);

        room.messages.set(voice.id, {

            owner: socket.id,

            text: "",

            type: "voice",

            deleted: false

        });


        // Voice message sent

        socket.emit("messageStatus", {

            id: voice.id,

            status: "sent"

        });


        // Send voice to stranger

        io.to(partnerId).emit(
            "receiveVoice",
            {

                id: voice.id,

                audio: voice.audio,

                duration: voice.duration,

                mimeType: voice.mimeType

            }
        );

        console.log(
            "Voice message sent:",
            voice.duration.toFixed(1),
            "seconds"
        );

    });


    // =====================================
    // DELETE MESSAGE
    // NEW FEATURE
    // =====================================

    socket.on("deleteMessage", (id) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        if (
            !partnerId ||
            !room ||
            typeof id !== "string"
        ) return;

        const message =
            room.messages.get(id);

        if (
            !message ||
            message.owner !== socket.id ||
            message.deleted
        ) return;


        // Mark as deleted

        message.deleted = true;

        message.text = "";


        // Remove reaction

        room.reactions.delete(id);


        const result = {

            id: id

        };


        // Delete from sender

        socket.emit(
            "messageDeleted",
            result
        );


        // Delete from stranger

        io.to(partnerId).emit(
            "messageDeleted",
            result
        );

    });


    // =====================================
    // MESSAGE DELIVERED
    // =====================================

    socket.on("messageDelivered", (id) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        if (
            !partnerId ||
            !room ||
            typeof id !== "string" ||
            !room.ids.has(id)
        ) return;

        io.to(partnerId).emit(
            "messageStatus",
            {

                id: id,

                status: "delivered"

            }
        );

    });


    // =====================================
    // MESSAGE SEEN
    // =====================================

    socket.on("messageSeen", (id) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        if (
            !partnerId ||
            !room ||
            typeof id !== "string" ||
            !room.ids.has(id)
        ) return;

        io.to(partnerId).emit(
            "messageStatus",
            {

                id: id,

                status: "seen"

            }
        );

    });


    // =====================================
    // TYPING INDICATOR
    // =====================================

    socket.on("typing", (isTyping) => {

        const partnerId =
            partners.get(socket.id);

        if (!partnerId) return;

        io.to(partnerId).emit(
            "typing",
            Boolean(isTyping)
        );

    });


    // =====================================
    // EMOJI REACTION
    // =====================================

    socket.on("messageReaction", (data) => {

        const partnerId =
            partners.get(socket.id);

        const room =
            chatMessages.get(socket.id);

        const allowed = [

            "❤️",

            "😂",

            "😮",

            "😢",

            "👍"

        ];

        if (
            !partnerId ||
            !room ||
            !data ||
            !room.ids.has(data.id) ||
            !allowed.includes(data.emoji)
        ) return;


        // Deleted message cannot react

        const message =
            room.messages.get(data.id);

        if (
            !message ||
            message.deleted
        ) return;


        const emoji =
            room.reactions.get(data.id)
            === data.emoji
            ? ""
            : data.emoji;

        if (emoji) {

            room.reactions.set(
                data.id,
                emoji
            );

        } else {

            room.reactions.delete(
                data.id
            );

        }

        const result = {

            id: data.id,

            emoji: emoji

        };

        socket.emit(
            "messageReaction",
            result
        );

        io.to(partnerId).emit(
            "messageReaction",
            result
        );

    });


    // =====================================
    // LEAVE CHAT
    // =====================================

    socket.on("leaveChat", () => {

        leaveChat(socket);

    });


    // =====================================
    // DISCONNECT
    // =====================================

    socket.on("disconnect", () => {

        leaveChat(socket);

        updateOnlineCount();

        console.log(
            "User disconnected:",
            socket.id
        );

    });

});


// =========================================
// START SERVER
// =========================================

server.listen(PORT, () => {

    console.log(

        `Stranexa running at http://localhost:${PORT}`

    );

});