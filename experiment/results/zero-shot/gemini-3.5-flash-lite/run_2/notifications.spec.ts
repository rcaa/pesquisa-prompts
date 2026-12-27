describe("Notifications", () => {
  let user: any;
  let anotherUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "edgar.johns" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "heath.block" }).then((u) => {
      anotherUser = u;
    });
  });

  it("renders notifications and updates badge count when viewing and dismissing notifications", () => {
    cy.loginByXstate("edgar.johns");

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);

    cy.getBySel("nav-top-notifications-count")
      .invoke("text")
      .then((badgeCount) => {
        const initialCount = parseInt(badgeCount, 10);
        expect(initialCount).to.be.greaterThan(0);

        cy.getBySelLike("notification-mark-read")
          .first()
          .click();

        cy.getBySel("nav-top-notifications-count")
          .invoke("text")
          .then((newBadgeCount) => {
            const updatedCount = parseInt(newBadgeCount, 10);
            expect(updatedCount).to.equal(initialCount - 1);
          });
      });
  });

  it("receives a notification when another user likes a transaction", () => {
    cy.loginByXstate("edgar.johns");

    cy.database("find", "transactions", { senderId: user.id }).then((transaction: any) => {
      cy.logoutByXstate();

      cy.loginByXstate("heath.block");
      cy.visit("/");

      cy.getBySelLike("transaction-item").contains(transaction.description).parents("[data-test*=transaction-item]").within(() => {
        cy.getBySelLike("like-button").click();
      });

      cy.logoutByXstate();

      cy.loginByXstate("edgar.johns");
      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySel("notifications-list").should("contain", "heath.block liked a transaction");
    });
  });

  it("receives a notification when another user comments on a transaction", () => {
    cy.loginByXstate("edgar.johns");

    cy.database("find", "transactions", { senderId: user.id }).then((transaction: any) => {
      cy.logoutByXstate();

      cy.loginByXstate("heath.block");
      cy.visit("/");

      cy.getBySelLike("transaction-item").contains(transaction.description).parents("[data-test*=transaction-item]").within(() => {
        cy.getBySelLike("comment-button").click();
      });

      cy.getBySelLike("comment-input").type("Great job!{enter}");

      cy.logoutByXstate();

      cy.loginByXstate("edgar.johns");
      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySel("notifications-list").should("contain", "heath.block commented on a transaction");
    });
  });

  it("receives a notification when another user requests payment", () => {
    cy.loginByXstate("heath.block");
    cy.visit("/transaction/new");

    cy.getBySelLike("user-list-item").contains(user.firstName).click();
    cy.getBySel("amount-input").type("50");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.logoutByXstate();

    cy.loginByXstate("edgar.johns");
    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySel("notifications-list").should("contain", "heath.block requested payment");
  });
});
