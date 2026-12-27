/// <reference types="cypress" />

describe("Notifications Feature", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Notification UI and Interaction", () => {
    beforeEach(() => {
      cy.loginByXstate("Katharina_Bernier");
      cy.visit("/notifications");
    });

    it("should display the notification badge count in the navbar", () => {
      cy.getBySel("nav-top-notifications-count")
        .invoke("text")
        .then((text) => {
          const count = parseInt(text);
          expect(count).to.be.greaterThan(0);
        });
    });

    it("should list unread notifications and allow dismissing them", () => {
      cy.getBySel("notifications-list").should("be.visible");
      
      // Get the first notification ID from the list item data-test
      cy.getBySelLike("notification-list-item-")
        .first()
        .invoke("attr", "data-test")
        .then((dataTest) => {
          const notificationId = dataTest?.split("-").pop();
          
          cy.server();
          cy.route("PATCH", `/notifications/${notificationId}`).as("dismissNotification");

          cy.getBySel(`notification-mark-read-${notificationId}`).click();

          cy.wait("@dismissNotification").its("status").should("equal", 204);
          
          // Verify the item is removed from the list
          cy.getBySel(`notification-list-item-${notificationId}`).should("not.exist");
        });
    });
  });

  describe("Notification Triggers", () => {
    it("should show a new notification when a user receives a payment", () => {
      // Seeded user Katharina_Bernier (sender) to Iva_Herzog (receiver)
      cy.loginByXstate("Katharina_Bernier");
      
      cy.createTransaction({
        transactionType: "payment",
        amount: 50,
        description: "Dinner",
        sender: { id: "u7B4gPH6" }, // Katharina_Bernier
        receiver: { id: "595df800-3fc1-11e7-a919-92ebcb67fe33" }, // Iva_Herzog
      });

      cy.logoutByXstate();
      cy.loginByXstate("Iva_Herzog");
      cy.visit("/notifications");

      cy.getBySel("notifications-list")
        .should("contain", "Katharina Bernier received payment");
    });

    it("should show a new notification when a user likes a transaction", () => {
      cy.loginByXstate("Katharina_Bernier");
      
      // Navigate to a transaction and like it
      cy.visit("/");
      cy.getBySelLike("transaction-item").first().click();
      cy.getBySel("transaction-like-button").click();

      // Switch to the user who owns the transaction to see the notification
      cy.logoutByXstate();
      cy.loginByXstate("Edith_Kozey");
      cy.visit("/notifications");

      cy.getBySel("notifications-list")
        .should("contain", "Katharina Bernier liked a transaction");
    });
  });

  describe("Empty State", () => {
    it("should display an empty state illustration when no notifications exist", () => {
      // Use a user with no notifications
      cy.loginByXstate("William_Kutch");
      cy.visit("/notifications");
      
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("empty-list-header").should("contain", "No Notifications");
    });
  });
});
