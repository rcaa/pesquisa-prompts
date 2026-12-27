describe("Notifications", () => {
  let userWithNotifications: any;

  beforeEach(() => {
    cy.task("db:seed");

    // Retrieve a user who has unread notifications post-seed
    cy.database("filter", "notifications", { isRead: false }).then((notifications: any) => {
      const firstUnreadNotif = notifications[0];
      cy.database("find", "users", { id: firstUnreadNotif.userId }).then((user: any) => {
        userWithNotifications = user;
        cy.loginByXstate(userWithNotifications.username);
      });
    });
  });

  it("renders the notifications list and displays unread notification badge count", () => {
    cy.database("filter", "notifications", {
      userId: userWithNotifications.id,
      isRead: false,
    }).then((unreadNotifs: any) => {
      const count = unreadNotifs.length;

      // Verify unread notification count badge in header
      cy.getBySel("nav-top-notifications-count").should("contain", count);

      // Navigate to notifications page
      cy.getBySel("nav-top-notifications-link").click();

      // Assert path and notifications list content
      cy.location("pathname").should("equal", "/notifications");
      cy.getBySel("notifications-list").should("be.visible");
      cy.getBySelLike("notification-list-item-").should("have.length", count);
    });
  });

  it("allows a user to dismiss a notification", () => {
    cy.database("filter", "notifications", {
      userId: userWithNotifications.id,
      isRead: false,
    }).then((unreadNotifs: any) => {
      const initialCount = unreadNotifs.length;

      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySel("notifications-list").should("be.visible");

      // Dismiss the first notification
      cy.getBySelLike("notification-mark-read-").first().click();

      // Assert updated notification count
      if (initialCount - 1 > 0) {
        cy.getBySelLike("notification-list-item-").should("have.length", initialCount - 1);
        cy.getBySel("nav-top-notifications-count").should("contain", initialCount - 1);
      } else {
        cy.getBySel("empty-list").should("be.visible");
      }
    });
  });

  it("displays empty notifications state when all notifications are dismissed", () => {
    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySel("notifications-list").should("be.visible");

    // Dismiss each notification in the list
    cy.getBySelLike("notification-mark-read-").each(($btn) => {
      cy.wrap($btn).click({ force: true });
    });

    // Verify empty list state rendering
    cy.getBySel("empty-list").should("be.visible");
    cy.getBySel("notifications-list").should("not.exist");
  });

  it("creates a notification when another user likes a transaction", () => {
    let sender: any;
    let receiver: any;
    let transaction: any;

    cy.database("find", "users", { username: "Heath93" }).then((u1: any) => {
      sender = u1;
      cy.database("find", "users", { username: "Ted.Mullins" }).then((u2: any) => {
        receiver = u2;
        cy.database("find", "transactions", { senderId: receiver.id }).then((tx: any) => {
          transaction = tx;

          // Sender logs in and likes Receiver's transaction
          cy.loginByXstate(sender.username);
          cy.visit(`/transaction/${transaction.id}`);
          cy.getBySelLike("transaction-like-button").click();

          // Switch to Receiver to inspect notifications
          cy.switchUser(receiver.username);
          cy.getBySel("nav-top-notifications-link").click();
          cy.getBySel("notifications-list").should("be.visible");
          cy.getBySelLike("notification-list-item-")
            .first()
            .should("contain", `${sender.firstName} ${sender.lastName} liked a transaction.`);
        });
      });
    });
  });

  it("creates a notification when another user comments on a transaction", () => {
    let sender: any;
    let receiver: any;
    let transaction: any;

    cy.database("find", "users", { username: "Heath93" }).then((u1: any) => {
      sender = u1;
      cy.database("find", "users", { username: "Ted.Mullins" }).then((u2: any) => {
        receiver = u2;
        cy.database("find", "transactions", { senderId: receiver.id }).then((tx: any) => {
          transaction = tx;

          // Sender logs in and comments on Receiver's transaction
          cy.loginByXstate(sender.username);
          cy.visit(`/transaction/${transaction.id}`);
          cy.getBySelLike("transaction-comment-input").type("Great transaction!{enter}");

          // Switch to Receiver to inspect notifications
          cy.switchUser(receiver.username);
          cy.getBySel("nav-top-notifications-link").click();
          cy.getBySel("notifications-list").should("be.visible");
          cy.getBySelLike("notification-list-item-")
            .first()
            .should("contain", `${sender.firstName} ${sender.lastName} commented on a transaction.`);
        });
      });
    });
  });

  it("creates a notification when receiving a payment request", () => {
    let sender: any;
    let receiver: any;

    cy.database("find", "users", { username: "Heath93" }).then((u1: any) => {
      sender = u1;
      cy.database("find", "users", { username: "Ted.Mullins" }).then((u2: any) => {
        receiver = u2;

        // Sender logs in and submits a payment request to Receiver
        cy.loginByXstate(sender.username);
        cy.getBySel("nav-top-new-transaction").click();
        cy.getBySel("user-list-search-input").type(receiver.username);
        cy.getBySelLike("user-option-").first().click();

        cy.getBySel("transaction-create-amount-input").type("45");
        cy.getBySel("transaction-create-description-input").type("Dinner split");
        cy.getBySel("transaction-create-submit-request").click();

        // Switch to Receiver and verify payment request notification
        cy.switchUser(receiver.username);
        cy.getBySel("nav-top-notifications-link").click();
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item-")
          .first()
          .should("contain", `${sender.firstName} ${sender.lastName} requested payment.`);
      });
    });
  });
});
