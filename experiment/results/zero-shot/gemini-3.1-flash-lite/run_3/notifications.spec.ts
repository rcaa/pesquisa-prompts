import { NotificationResponseItem } from "../../../src/models";

describe("Notifications", () => {
  const { username, password } = { username: "johndoe", password: "password123" };

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(username, password);
  });

  it("should display the correct number of unread notifications in the nav badge", () => {
    cy.database("find", "users", { username }).then((user: any) => {
      cy.database("filter", "notifications", { userId: user.id }).then((notifications: NotificationResponseItem[]) => {
        const unreadCount = notifications.filter((n) => !n.isRead).length;
        
        cy.getBySel("nav-top-notifications-count")
          .should("be.visible")
          .and("contain", unreadCount);
      });
    });
  });

  it("should navigate to the notifications page and display the list", () => {
    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
  });

  it("should allow a user to dismiss a notification", () => {
    cy.getBySel("nav-top-notifications-link").click();
    
    // Get the first notification item
    cy.getBySelLike("notification-list-item-").first().then(($el) => {
      const id = $el.attr("data-test")?.split("-").pop();
      
      cy.getBySel(`notification-mark-read-${id}`).click();
      
      // Verify it is removed from the list
      cy.getBySel(`notification-list-item-${id}`).should("not.exist");
    });
  });

  it("should update the badge count after dismissing a notification", () => {
    cy.getBySel("nav-top-notifications-count").invoke("text").then((initialCount) => {
      const count = parseInt(initialCount);
      
      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySelLike("notification-mark-read-").first().click();
      
      cy.visit("/");
      
      if (count > 1) {
        cy.getBySel("nav-top-notifications-count").should("contain", count - 1);
      } else {
        cy.getBySel("nav-top-notifications-count").should("not.exist");
      }
    });
  });

  it("should show an empty state when no notifications are present", () => {
    // Clear notifications via database task if possible, or navigate to a user with no notifications
    cy.database("find", "users", { username: "eddie" }).then((user: any) => {
      cy.logoutByXstate();
      cy.loginByXstate("eddie", password);
      
      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySel("empty-list-header").should("contain", "No Notifications");
    });
  });

  it("should reflect new notifications after a transaction action", () => {
    // Perform a transaction to trigger a notification for the receiver
    cy.database("find", "users", { username: "devin" }).then((receiver: any) => {
      cy.createTransaction({
        transactionType: "payment",
        amount: 50,
        description: "Test Notification",
        sender: { id: "g589u88" }, // johndoe
        receiver: { id: receiver.id },
      });

      cy.logoutByXstate();
      cy.loginByXstate("devin", password);
      
      cy.getBySel("nav-top-notifications-count").should("be.visible");
      cy.getBySel("nav-top-notifications-link").click();
      cy.getBySelLike("notification-list-item-").should("have.length.at.least", 1);
    });
  });
});
