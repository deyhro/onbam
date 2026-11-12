package com.onbam.backend.user.repository;

import com.onbam.backend.user.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;


public interface UserRepository extends JpaRepository<UserEntity, Long> {

   
}
