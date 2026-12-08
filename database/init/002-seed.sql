USE indoor_sports;
INSERT IGNORE INTO sports (id,name,description) VALUES
(1,'Pickleball','Fast-paced court sport for all skill levels.'),
(2,'Padel','Play on one of our two dedicated padel courts.'),
(3,'Indoor Ground','A shared indoor space for cricket and futsal.');

INSERT IGNORE INTO courts (id,sport_id,name,resource_key,description) VALUES
(1,1,'Pickleball Court','pickleball','Dedicated pickleball court.'),
(2,2,'Red Padel Court','red-padel','Red carpet padel court.'),
(3,2,'Blue Padel Court','blue-padel','Blue carpet padel court.'),
(4,3,'Indoor Ground','indoor-ground','Shared physical space for indoor cricket or futsal.');

INSERT IGNORE INTO pricing_rules (court_id,daytime_rate,lights_rate) VALUES
(1,500.00,700.00),(2,1000.00,1200.00),(3,1000.00,1200.00),(4,700.00,900.00);

INSERT IGNORE INTO facility_settings (setting_key,setting_value) VALUES
('daytime_start','08:00'),('lights_start','18:00'),('lights_end','00:00'),
('facility_open','08:00'),('facility_close','00:00'),('timezone','Asia/Karachi'),('advance_percent','10');
