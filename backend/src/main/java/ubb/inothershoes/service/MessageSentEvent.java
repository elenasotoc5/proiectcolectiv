package ubb.inothershoes.service;

import ubb.inothershoes.model.MessageResponse;

/** Published when a message is saved; broadcast to subscribers once the transaction commits. */
public record MessageSentEvent(MessageResponse message) {}
