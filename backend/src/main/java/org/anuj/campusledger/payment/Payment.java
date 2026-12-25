package org.anuj.campusledger.payment;

import org.anuj.campusledger.fee.StudentFee;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.anuj.campusledger.event.Event;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Entity
public class Payment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name ="student_fee_id")
    private StudentFee studentFee;
    @ManyToOne
    @JoinColumn(name = "event_id",nullable = true)
    private Event event;
    @ManyToOne
    @JoinColumn(name = "user_id")
    private org.anuj.campusledger.user.User user;

    private BigDecimal amount;
    @Enumerated(EnumType.STRING)
    private PaymentMode paymentMode;

    @Enumerated(EnumType.STRING)
    private PaymentGateway paymentGateway;

    @Column(unique = true)
    private String transactionId;

    @Enumerated(EnumType.STRING)
    private PaymentStatus paymentStatus;

    private Boolean isDelayed;

    private LocalDate paidAt;
}
