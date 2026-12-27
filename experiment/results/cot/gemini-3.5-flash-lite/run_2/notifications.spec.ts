describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
    // Login as a user who has notifications seeded (e.g., tarranger)
    cy.loginByXstate("tarranger");
  });

  it("renders notifications and displays unread badge count in navigation", () => {
    cy.database("find", "users", { username: "tarranger" }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then((notifications: any) => {
        const unreadCount = notifications.length;

        // Verify top nav notification badge count
        cy.getBySel("nav-top-notifications-count")
          .should("be.visible")
          .and("contain", unreadCount);

        // Navigate to notifications page
        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");

        // Verify notifications list is rendered with the expected number of items
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item-").should("have.length", unreadCount);
      });
    });
  });

  it("allows a user to dismiss a notification", () => {
    cy.database("find", "users", { username: "tarranger" }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then((notifications: any) => {
        const initialCount = notifications.length;
        const targetNotification = notifications[0];

        cy.visit("/notifications");
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item-").should("have.length", initialCount);

        // Server intercept for marking notification as read
        cy.server();
        cy.route("PATCH", `/notifications/${targetNotification.id}`).as("updateNotification");

        // Click dismiss / mark as read on the first notification item
        cy.getBySel(`notification-mark-read-${targetNotification.id}`).click();

        cy.wait("@updateNotification").its("status").should("eq", 204);

        // Verify the notification item is removed or badge count updates
        cy.getBySelLike("notification-list-item-").should("have.length", initialCount - 1);
        cy.getBySel("nav-top-notifications-count").should("contain", initialCount - 1);
      });
    });
  });

  it("displays empty notifications state when all notifications are read or none exist", () => {
    cy.database("find", "users", { username: "tarranger" }).then((user: any) => {
      // Mark all notifications as read via API or database helper if applicable,
      // or switch to a user with no notifications such as 'rika'
      cy.switchUser("rika");
      cy.visit("/notifications");

      cy.getBySel("empty-list-Header").should("be.visible").and("contain", "No Notifications");
      cy.getBySel("nav-top-notifications-count").should("not.contain", "1");
    });
  });
});
