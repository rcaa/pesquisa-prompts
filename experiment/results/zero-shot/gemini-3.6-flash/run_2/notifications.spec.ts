describe("Notifications", () => {
  let userA: any;
  let userB: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      userA = user;
    });

    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      userB = user;
    });
  });

  it("renders the unread notifications list and navbar badge count", () => {
    cy.loginByXstate(userA.username);

    cy.database("filter", "notifications", { userId: userA.id, isRead: false }).then(
      (notifications: any[]) => {
        cy.getBySel("nav-top-notifications-count").should("contain", notifications.length);

        cy.getBySel("nav-top-notifications-link").click();

        cy.location("pathname").should("eq", "/notifications");
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item").should("have.length", notifications.length);
      }
    );
  });

  it("allows a user to dismiss a notification", () => {
    cy.loginByXstate(userA.username);

    cy.database("filter", "notifications", { userId: userA.id, isRead: false }).then(
      (notifications: any[]) => {
        const initialCount = notifications.length;

        cy.getBySel("nav-top-notifications-link").click();
        cy.getBySelLike("notification-list-item").should("have.length", initialCount);

        const notificationToDismiss = notifications[0];
        cy.getBySel(`notification-mark-read-${notificationToDismiss.id}`).click();

        cy.getBySel(`notification-list-item-${notificationToDismiss.id}`).should("not.exist");

        if (initialCount - 1 > 0) {
          cy.getBySel("nav-top-notifications-count").should("contain", initialCount - 1);
          cy.getBySelLike("notification-list-item").should("have.length", initialCount - 1);
        } else {
          cy.getBySel("empty-list").should("be.visible");
        }
      }
    );
  });

  it("allows a user to dismiss all notifications and see the empty state", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySelLike("notification-mark-read-").each(($btn) => {
      cy.wrap($btn).click();
    });

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list").should("be.visible");
    cy.getBySel("nav-top-notifications-count").should("not.exist");
  });

  it("creates a notification when another user likes a transaction", () => {
    cy.database("find", "transactions", { senderId: userA.id }).then((transaction: any) => {
      cy.loginByXstate(userB.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySelLike("transaction-like-button").click();

      cy.switchUser(userA.username);
      cy.getBySel("nav-top-notifications-link").click();

      cy.getBySel("notifications-list")
        .should("be.visible")
        .and("contain", `${userB.firstName} ${userB.lastName} liked a transaction.`);
    });
  });

  it("creates a notification when another user comments on a transaction", () => {
    cy.database("find", "transactions", { senderId: userA.id }).then((transaction: any) => {
      const commentText = "Great transaction!";

      cy.loginByXstate(userB.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySelLike("transaction-comment-input").type(`${commentText}{enter}`);

      cy.switchUser(userA.username);
      cy.getBySel("nav-top-notifications-link").click();

      cy.getBySel("notifications-list")
        .should("be.visible")
        .and("contain", `${userB.firstName} ${userB.lastName} commented on a transaction.`);
    });
  });

  it("renders mark as read icon button and handles dismissal on mobile viewports", () => {
    cy.viewport("iphone-6");
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("eq", "/notifications");

    cy.getBySelLike("notification-mark-read-").first().click();
    cy.getBySelLike("notification-list-item").should("exist");
  });
});
