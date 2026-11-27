SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS services (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    duration_minutes INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    vk_user_id BIGINT NOT NULL,
    service_id INT NOT NULL,
    booking_date DATE NOT NULL,
    booking_time VARCHAR(5) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_service FOREIGN KEY (service_id) REFERENCES services(id),
    UNIQUE KEY unique_slot (booking_date, booking_time),
    UNIQUE KEY unique_user (vk_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO services (id, name, description, duration_minutes) VALUES
    (1, 'Стрижка', 'Подберём форму и длину, выполним стрижку и лёгкую укладку.', 60),
    (2, 'Укладка', 'Уложим волосы феном или создадим мягкие локоны.', 45),
    (3, 'Маникюр', 'Придадим форму ногтям и бережно обработаем кутикулу.', 50),
    (4, 'Оформление бровей', 'Подберём форму бровей и скорректируем её пинцетом.', 30)
ON DUPLICATE KEY UPDATE id = services.id;
