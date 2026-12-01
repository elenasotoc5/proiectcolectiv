package ubb.inothershoes.service;

import ubb.inothershoes.model.MessageResponse;

public record MessageSentEvent(MessageResponse message) {}
