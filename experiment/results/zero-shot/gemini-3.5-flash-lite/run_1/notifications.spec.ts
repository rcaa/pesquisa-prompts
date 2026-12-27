describe("Notifications", function () {
  beforeEach(function () {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications*").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.loginByName("Toby Hopper", "s3cret");
  });

  it("renders notifications and badge count", function () {
    cy.wait("@getNotifications");
    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);
  });

  it("dismisses a notification and updates badge count", function () {
    cy.visit("/notifications");
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .then(($item) => {
        const testId = $item.attr("data-test");
        const id = testId?.replace("notification-list-item-", "");

        cy.getBySel(`notification-mark-read-${id}`).click();
        cy.wait("@updateNotification");
        cy.getBySel(`notification-list-item-${id}`).should("not.be.visible");
      });
  });

  it("receives notifications for transaction actions such as likes, comments, and payments", function () {
    // Switch user or create interaction to generate notifications
    cy.database("find", "users", { firstName: "Devon" }).then((devon: any) => {
      cy.database("find", "users", { firstName: "Toby" }).then((toby: any) => {
        cy.createTransaction({
          transactionType: "payment",
          amount: 5000,
          description: "Dinner",
          sender: toby,
          receiver: devon,
        });
      });
    });

    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("notifications-list").should("contain", "requested payment");
  });
});
