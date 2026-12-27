describe("Notifications", () => {
  const ctx = {
    userA: {} as any,
    userB: {} as any,
    userC: {} as any,
  };

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("filter", "users", {}).then((users: any[]) => {
      ctx.userA = users[0];
      ctx.userB = users[1];
      ctx.userC = users[2];
    });
  });

  it("renders the notifications list and header badge count", () => {
    cy.database("filter", "notifications", {
      userId: ctx.userA.id,
      isRead: false,
    }).then((notifications: any[]) => {
      cy.loginByXstate(ctx.userA.username);

      cy.getBySel("nav-top-notifications-count").should("contain", notifications.length);

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      cy.getBySel("notifications-list").should("be.visible");
      cy.getBySelLike("notification-list-item-").should("have.length", notifications.length);
    });
  });

  it("allows a user to dismiss / mark read a notification", () => {
    cy.loginByXstate(ctx.userA.username);
    cy.visit("/notifications");

    cy.getBySelLike("notification-list-item-").then(($items) => {
      const initialCount = $items.length;

      cy.getBySelLike("notification-mark-read-").first().click();

      if (initialCount > 1) {
        cy.getBySelLike("notification-list-item-").should(
          "have.length",
          initialCount - 1
        );
      } else {
        cy.getBySel("empty-list").should("be.visible");
      }
    });
  });

  it("creates notification when another user likes a transaction", () => {
    cy.loginByApi(ctx.userB.username).then(() => {
      cy.database("filter", "transactions", { receiverId: ctx.userA.id }).then(
        (transactions: any[]) => {
          const transaction = transactions[0];
          cy.request("POST", `${Cypress.env("apiUrl")}/likes/${transaction.id}`, {});
        }
      );
    });

    cy.switchUser(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .contains(`${ctx.userB.firstName} ${ctx.userB.lastName} liked a transaction.`)
      .should("be.visible");
  });

  it("creates notification when another user comments on a transaction", () => {
    const commentContent = "Great transaction!";

    cy.loginByApi(ctx.userB.username).then(() => {
      cy.database("filter", "transactions", { receiverId: ctx.userA.id }).then(
        (transactions: any[]) => {
          const transaction = transactions[0];
          cy.request("POST", `${Cypress.env("apiUrl")}/comments/${transaction.id}`, {
            content: commentContent,
          });
        }
      );
    });

    cy.switchUser(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .contains(`${ctx.userB.firstName} ${ctx.userB.lastName} commented on a transaction.`)
      .should("be.visible");
  });

  it("creates notification when another user requests payment", () => {
    cy.loginByXstate(ctx.userB.username);

    cy.createTransaction({
      transactionType: "request",
      amount: 45,
      description: "Dinner split",
      sender: ctx.userB,
      receiver: ctx.userA,
    });

    cy.switchUser(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .contains(`${ctx.userB.firstName} ${ctx.userB.lastName} requested payment.`)
      .should("be.visible");
  });

  it("displays empty state when user has no unread notifications", () => {
    cy.loginByXstate(ctx.userA.username);
    cy.visit("/notifications");

    cy.get("body").then(($body) => {
      if ($body.find('[data-test^="notification-mark-read-"]').length > 0) {
        cy.getBySelLike("notification-mark-read-").each(($btn) => {
          cy.wrap($btn).click();
        });
      }
    });

    cy.getBySel("empty-list").should("be.visible");
    cy.getBySel("notifications-list").should("not.exist");
  });
});
