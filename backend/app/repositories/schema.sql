CREATE TABLE IF NOT EXISTS curriculum_versions (
    version INT AUTO_INCREMENT PRIMARY KEY,
    published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    content JSON NOT NULL
);
CREATE TABLE IF NOT EXISTS curriculum_draft (
    id INT PRIMARY KEY,
    content JSON NOT NULL
);
CREATE TABLE IF NOT EXISTS students (
    student_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    learning_mode ENUM('adaptive','traditional') NOT NULL,
    curriculum_version INT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    diagnostic_completed BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (curriculum_version) REFERENCES curriculum_versions(version)
);
CREATE TABLE IF NOT EXISTS users (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) COLLATE utf8mb4_bin UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    role ENUM('student','instructor') NOT NULL,
    student_id INT UNIQUE,
    session_marker VARCHAR(64) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
CREATE TABLE IF NOT EXISTS student_topic_progress (
    student_id INT NOT NULL,
    topic_id INT NOT NULL,
    progress JSON NOT NULL,
    PRIMARY KEY(student_id,topic_id),
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
CREATE TABLE IF NOT EXISTS quiz_attempts (
    attempt_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    result JSON NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
CREATE TABLE IF NOT EXISTS activity_events (
    event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    details JSON NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
CREATE TABLE IF NOT EXISTS assessment_sessions (
    token VARBINARY(256) PRIMARY KEY,
    student_id INT NOT NULL,
    snapshot JSON NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
CREATE TABLE IF NOT EXISTS submission_receipts (
    student_id INT NOT NULL,
    request_id VARBINARY(400) NOT NULL,
    receipt JSON NOT NULL,
    PRIMARY KEY(student_id,request_id),
    FOREIGN KEY (student_id) REFERENCES students(student_id)
);
