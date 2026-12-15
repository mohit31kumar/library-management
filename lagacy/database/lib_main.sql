-- Database: lib_main
-- Export: 2026-12-15T10:38:22.308Z

CREATE DATABASE IF NOT EXISTS `lib_main`;
USE `lib_main`;

DROP TABLE IF EXISTS `faculty`;
CREATE TABLE `faculty` (
  `full_reg_no` int(11) NOT NULL,
  `name` varchar(250) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL CHECK (`email` like '%@poornima.edu.in'),
  PRIMARY KEY (`full_reg_no`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

DROP TABLE IF EXISTS `logs`;
CREATE TABLE `logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `full_reg_no` varchar(20) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `branch` varchar(50) DEFAULT NULL,
  `year` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `entry_date` date DEFAULT NULL,
  `entry_time` time DEFAULT NULL,
  `exit_date` date DEFAULT NULL,
  `exit_time` time DEFAULT NULL,
  `role` enum('Student','Faculty') DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=75 DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

DROP TABLE IF EXISTS `password`;
CREATE TABLE `password` (
  `id` varchar(30) NOT NULL,
  `pass` varchar(30) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

DROP TABLE IF EXISTS `students`;
CREATE TABLE `students` (
  `full_reg_no` varchar(20) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `branch` varchar(50) DEFAULT NULL,
  `year` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`full_reg_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

