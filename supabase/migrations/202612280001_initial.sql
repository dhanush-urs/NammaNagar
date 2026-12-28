-- Apply once as an administrator, never via the app role.
CREATE SCHEMA nammanagar;
REVOKE ALL ON SCHEMA nammanagar FROM PUBLIC;
SET LOCAL search_path TO nammanagar;

CREATE TABLE areas (
	name VARCHAR(100) NOT NULL,
	city VARCHAR(100) NOT NULL,
	description VARCHAR(1200),
	lat FLOAT NOT NULL,
	lng FLOAT NOT NULL,
	state VARCHAR,
	demo BOOLEAN,
	requester VARCHAR(200),
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (name)
);
ALTER TABLE areas ENABLE ROW LEVEL SECURITY;
CREATE TABLE attempts (
	client VARCHAR,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id)
);
CREATE INDEX ix_attempts_client ON attempts (client);
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
CREATE TABLE image_assets (
	name VARCHAR(45) NOT NULL,
	content BYTEA NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (name)
);
ALTER TABLE image_assets ENABLE ROW LEVEL SECURITY;
CREATE TABLE activity (
	area_id INTEGER,
	action VARCHAR(300),
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id)
);
CREATE INDEX ix_activity_area_id ON activity (area_id);
ALTER TABLE activity ENABLE ROW LEVEL SECURITY;
CREATE TABLE users (
	name VARCHAR(80) NOT NULL,
	email VARCHAR(200) NOT NULL,
	password VARCHAR NOT NULL,
	role VARCHAR NOT NULL,
	active BOOLEAN,
	area_id INTEGER,
	version INTEGER,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (email),
	FOREIGN KEY(area_id) REFERENCES areas (id)
);
CREATE INDEX ix_users_area_id ON users (area_id);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE TABLE announcements (
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_announcements_area_id ON announcements (area_id);
CREATE INDEX ix_announcements_user_id ON announcements (user_id);
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
CREATE TABLE area_administrators (
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (area_id, user_id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_area_administrators_area_id ON area_administrators (area_id);
CREATE INDEX ix_area_administrators_user_id ON area_administrators (user_id);
ALTER TABLE area_administrators ENABLE ROW LEVEL SECURITY;
CREATE TABLE complaints (
	code VARCHAR NOT NULL,
	lat FLOAT NOT NULL,
	lng FLOAT NOT NULL,
	status VARCHAR,
	priority VARCHAR,
	assigned VARCHAR(120),
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (code),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_complaints_area_id ON complaints (area_id);
CREATE INDEX ix_complaints_user_id ON complaints (user_id);
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
CREATE TABLE emergency_contacts (
	state VARCHAR,
	phone VARCHAR(22) NOT NULL,
	verified BOOLEAN,
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_emergency_contacts_area_id ON emergency_contacts (area_id);
CREATE INDEX ix_emergency_contacts_user_id ON emergency_contacts (user_id);
ALTER TABLE emergency_contacts ENABLE ROW LEVEL SECURITY;
CREATE TABLE essential_facilities (
	address VARCHAR(220) NOT NULL,
	phone VARCHAR(22),
	lat FLOAT NOT NULL,
	lng FLOAT NOT NULL,
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_essential_facilities_area_id ON essential_facilities (area_id);
CREATE INDEX ix_essential_facilities_user_id ON essential_facilities (user_id);
ALTER TABLE essential_facilities ENABLE ROW LEVEL SECURITY;
CREATE TABLE notifications (
	user_id INTEGER NOT NULL,
	area_id INTEGER NOT NULL,
	message VARCHAR(2400),
	code VARCHAR,
	seen BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id),
	FOREIGN KEY(area_id) REFERENCES areas (id)
);
CREATE INDEX ix_notifications_area_id ON notifications (area_id);
CREATE INDEX ix_notifications_user_id ON notifications (user_id);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE TABLE rental_properties (
	rent INTEGER NOT NULL,
	deposit INTEGER NOT NULL,
	beds INTEGER NOT NULL,
	furnishing VARCHAR NOT NULL,
	availability VARCHAR NOT NULL,
	owner VARCHAR(80) NOT NULL,
	gallery JSON,
	state VARCHAR,
	reason VARCHAR,
	address VARCHAR(220) NOT NULL,
	phone VARCHAR(22),
	lat FLOAT NOT NULL,
	lng FLOAT NOT NULL,
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_rental_properties_area_id ON rental_properties (area_id);
CREATE INDEX ix_rental_properties_user_id ON rental_properties (user_id);
ALTER TABLE rental_properties ENABLE ROW LEVEL SECURITY;
CREATE TABLE service_providers (
	hours VARCHAR(100) NOT NULL,
	coverage VARCHAR(150) NOT NULL,
	state VARCHAR,
	reason VARCHAR,
	address VARCHAR(220) NOT NULL,
	phone VARCHAR(22),
	lat FLOAT NOT NULL,
	lng FLOAT NOT NULL,
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_service_providers_area_id ON service_providers (area_id);
CREATE INDEX ix_service_providers_user_id ON service_providers (user_id);
ALTER TABLE service_providers ENABLE ROW LEVEL SECURITY;
CREATE TABLE sessions (
	user_id INTEGER NOT NULL,
	token VARCHAR NOT NULL,
	version INTEGER NOT NULL,
	expires TIMESTAMP WITH TIME ZONE NOT NULL,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id),
	UNIQUE (token)
);
CREATE INDEX ix_sessions_user_id ON sessions (user_id);
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE TABLE suggestions (
	state VARCHAR,
	reason VARCHAR,
	area_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	title VARCHAR(140) NOT NULL,
	category VARCHAR(60) NOT NULL,
	description VARCHAR(2500) NOT NULL,
	photo VARCHAR,
	demo BOOLEAN,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(area_id) REFERENCES areas (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_suggestions_area_id ON suggestions (area_id);
CREATE INDEX ix_suggestions_user_id ON suggestions (user_id);
ALTER TABLE suggestions ENABLE ROW LEVEL SECURITY;
CREATE TABLE complaint_updates (
	complaint_id INTEGER NOT NULL,
	status VARCHAR NOT NULL,
	message VARCHAR(1500) NOT NULL,
	photo VARCHAR,
	user_id INTEGER NOT NULL,
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(complaint_id) REFERENCES complaints (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_complaint_updates_complaint_id ON complaint_updates (complaint_id);
CREATE INDEX ix_complaint_updates_user_id ON complaint_updates (user_id);
ALTER TABLE complaint_updates ENABLE ROW LEVEL SECURITY;
CREATE TABLE reviews (
	service_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	rating INTEGER NOT NULL,
	message VARCHAR(600),
	id SERIAL NOT NULL,
	created TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (service_id, user_id),
	CHECK (rating BETWEEN 1 AND 5),
	FOREIGN KEY(service_id) REFERENCES service_providers (id) ON DELETE CASCADE,
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_reviews_service_id ON reviews (service_id);
CREATE INDEX ix_reviews_user_id ON reviews (user_id);
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA nammanagar FROM PUBLIC;
-- Initial directory location only. Residents and admins add all local content.
INSERT INTO areas(name,city,description,lat,lng,state,demo,created)
VALUES ('Vijayanagar','Mysuru','Community directory for Vijayanagar, Mysuru. Submit listings and report local issues here.',12.334,76.619,'Approved',false,now());
