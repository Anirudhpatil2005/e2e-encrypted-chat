CREATE TABLE `chat_rooms` (
	`id` varchar(32) NOT NULL,
	`creatorDisplayName` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `chat_rooms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `media_files` (
	`id` varchar(32) NOT NULL,
	`messageId` varchar(32) NOT NULL,
	`roomId` varchar(32) NOT NULL,
	`mediaType` enum('image','audio','video') NOT NULL,
	`fileFormat` varchar(20) NOT NULL,
	`storageKey` varchar(512) NOT NULL,
	`fileSize` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `media_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` varchar(32) NOT NULL,
	`roomId` varchar(32) NOT NULL,
	`senderDisplayName` varchar(255) NOT NULL,
	`encryptedContent` longtext NOT NULL,
	`iv` varchar(255) NOT NULL,
	`messageType` enum('text','image','audio','video') NOT NULL DEFAULT 'text',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `room_participants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roomId` varchar(32) NOT NULL,
	`displayName` varchar(255) NOT NULL,
	`publicKeyJWK` longtext NOT NULL,
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `room_participants_id` PRIMARY KEY(`id`)
);
