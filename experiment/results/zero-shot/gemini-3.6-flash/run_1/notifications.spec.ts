describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("renders unread notifications list and navbar badge count", () => {
    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then(
        (notifications: any[]) => {
          cy.loginByXstate(user.username);

          if (notifications.length > 0) {
            cy.getBySel("nav-top-notifications-count").should(
              "contain",
              notifications.length.toString()
            );
          }

          cy.getBySel("nav-top-notifications-link").click();
          cy.location("pathname").should("equal", "/notifications");
          cy.getBySel("notifications-list").should("be.visible");
          cy.getBySelLike("notification-list-item").should(
            "have.length",
            notifications.length
          );
        }
      );
    });
  });

  it("allows a user to dismiss a notification", () => {
    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then(
        (notifications: any[]) => {
          expect(notifications.length).to.be.greaterThan(0);
          const firstNotification = notifications[0];

          cy.loginByXstate(user.username);
          cy.getBySel("nav-top-notifications-link").click();
          cy.location("pathname").should("equal", "/notifications");

          cy.getBySel(`notification-mark-read-${firstNotification.id}`).click();

          cy.getBySel(`notification-list-item-${firstNotification.id}`).should("not.exist");
          cy.getBySelLike("notification-list-item").should(
            "have.length",
            notifications.length - 1
          );
        }
      );
    });
  });

  it("renders empty state when user has no unread notifications", () => {
    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then(
        (notifications: any[]) => {
          cy.loginByXstate(user.username);
          cy.getBySel("nav-top-notifications-link").click();

          // Dismiss all notifications
          notifications.forEach((notification: any) => {
            cy.getBySel(`notification-mark-read-${notification.id}`).click();
          });

          cy.getBySel("notifications-list").should("not.exist");
          cy.getBySelLike("empty-list").should("be.visible");
        }
      );
    });
  });

  it("creates a notification when another user likes a transaction", () => {
    let transactionId: string;
    let recipientUser: any;
    let senderUser: any;

    cy.database("find", "users", { username: "Heath93" }).then((userA: any) => {
      recipientUser = userA;
      cy.database("find", "users", { username: "Alexandre_Schimmel" }).then((userB: any) => {
        senderUser = userB;
        cy.database("find", "transactions", { senderId: recipientUser.id }).then(
          (transaction: any) => {
            transactionId = transaction.id;

            // User B logs in and likes User A's transaction
            cy.loginByXstate(senderUser.username);
            cy.getBySelLike("transaction-item").filter(`:contains("${transaction.description}")`).first().click({ force: true });
            cy.getBySelLike("like-button").click();

            // Switch to User A and check notification
            cy.switchUser(recipientUser.username);
            cy.getBySel("nav-top-notifications-link").click();
            cy.getBySelLike("notification-list-item")
              .first()
              .should("contain", `${senderUser.firstName} ${senderUser.lastName} liked a transaction.`);
          }
        );
      });
    });
  });

  it("creates a notification when another user comments on a transaction", () => {
    let recipientUser: any;
    let senderUser: any;

    cy.database("find", "users", { username: "Heath93" }).then((userA: any) => {
      recipientUser = userA;
      cy.database("find", "users", { username: "Alexandre_Schimmel" }).then((userB: any) => {
        senderUser = userB;
        cy.database("find", "transactions", { senderId: recipientUser.id }).then(
          (transaction: any) => {
            // User B logs in and comments on User A's transaction
            cy.loginByXstate(senderUser.username);
            cy.getBySelLike("transaction-item").filter(`:contains("${transaction.description}")`).first().click({ force: true });
            cy.getBySelLike("comment-input").type("Great transaction!{enter}");

            // Switch to User A and check notification
            cy.switchUser(recipientUser.username);
            cy.getBySel("nav-top-notifications-link").click();
            cy.getBySelLike("notification-list-item")
              .first()
              .should("contain", `${senderUser.firstName} ${senderUser.lastName} commented on a transaction.`);
          }
        );
      });
    });
  });
});
