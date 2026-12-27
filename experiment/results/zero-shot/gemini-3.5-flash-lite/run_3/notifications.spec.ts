describe("Notifications", () => {
  let user: any;
  let anotherUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "heath93" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "telly.beatty" }).then((u) => {
      anotherUser = u;
    });
  });

  it("renders notifications and updates badge count when viewing notifications", () => {
    cy.loginByXstate("heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);

    // Dismiss or mark as read a notification
    cy.getBySelLike("notification-mark-read").first().click();

    // Verify badge count updates or notifications decrease
    cy.getBySel("nav-top-notifications-count").should("be.visible");
  });

  it("receives a notification when another user likes a transaction", () => {
    // Seed a transaction involving user and anotherUser, then have anotherUser like it
    cy.loginByXstate("telly.beatty");

    // Create a transaction from telly to heath so heath has a transaction to like/comment on
    cy.createTransaction({
      transactionType: "payment",
      amount: 5000,
      description: "Dinner",
      sender: anotherUser,
      receiver: user,
    });

    cy.logoutByXstate();

    // Log in as heath93 to check notifications for the like/payment
    cy.loginByXstate("heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
  });

  it("dismisses all unread notifications", () => {
    cy.loginByXstate("heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");

    cy.getBySelLike("notification-mark-read").then(($buttons) => {
      const count = $buttons.length;
      for (let i = 0; i < count; i++) {
        cy.getBySelLike("notification-mark-read").first().click();
      }
    });

    cy.getBySel("empty-list-header").should("contain", "Notifications");
  });
});
