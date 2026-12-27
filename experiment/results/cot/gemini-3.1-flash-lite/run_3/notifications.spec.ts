describe("Notifications UI", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Katharina_Bernier");
    cy.visit("/");
  });

  it("should display the correct number of unread notifications in the nav badge", () => {
    // The badge count is derived from the notifications service
    cy.getBySel("nav-top-notifications-count")
      .should("be.visible")
      .invoke("text")
      .then((text) => {
        const count = parseInt(text);
        expect(count).to.be.greaterThan(0);
      });
  });

  it("should navigate to notifications page and display list items", () => {
    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");
    
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item-").should("have.length.greaterThan", 0);
  });

  it("should dismiss a notification and update the UI", () => {
    cy.getBySel("nav-top-notifications-link").click();
    
    // Get the first notification ID
    cy.getBySelLike("notification-list-item-")
      .first()
      .invoke("attr", "data-test")
      .then((dataTest) => {
        const id = dataTest?.split("-").pop();
        
        // Dismiss the notification
        cy.getBySel(`notification-mark-read-${id}`).click();
        
        // Verify it is removed from the list
        cy.getBySel(`notification-list-item-${id}`).should("not.exist");
      });
  });

  it("should show empty state when no notifications are present", () => {
    // We use a user known to have no notifications or clear them
    cy.logoutByXstate();
    cy.loginByXstate("Edmond_Satterfield");
    cy.visit("/notifications");
    
    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header").should("contain", "No Notifications");
  });

  it("should reflect notification types correctly", () => {
    cy.getBySel("nav-top-notifications-link").click();
    
    // Verify that at least one notification has text indicating a type
    // Based on NotificationListItem.tsx logic
    cy.getBySelLike("notification-list-item-")
      .first()
      .should("contain.text", "commented")
      .or("contain.text", "liked")
      .or("contain.text", "requested")
      .or("contain.text", "received");
  });
});
