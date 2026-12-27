import { isMobile } from "../../support/utils";

describe("Notifications", () => {
  let user: any;
  let anotherUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "tara_parsons" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "heath_block" }).then((u) => {
      anotherUser = u;
    });
  });

  it("renders notifications and badge counts, and allows dismissing notifications", () => {
    // Login as user who has initial unread notifications (e.g. tara_parsons)
    cy.loginByXstate("tara_parsons");

    // Verify notifications count badge in the top navigation bar
    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();

    // Verify we are on the notifications page and list is visible
    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);

    // Get the first notification item and dismiss/mark it as read
    cy.getBySelLike("notification-list-item")
      .first()
      .then(($item) => {
        const testId = $item.attr("data-test");
        const id = testId?.replace("notification-list-item-", "");

        if (isMobile()) {
          cy.getBySel(`notification-mark-read-${id}`).click();
        } else {
          cy.getBySel(`notification-mark-read-${id}`).click();
        }

        // Verify the specific notification is removed/dismissed
        cy.getBySel(`notification-list-item-${id}`).should("not.be.visible");
      });
  });

  it("receives notifications when another user likes or comments on a transaction", () => {
    // Create a transaction from user (tara_parsons) to anotherUser (heath_block)
    cy.loginByXstate("tara_parsons");
    cy.createTransaction({
      transactionType: "payment",
      amount: 5000,
      description: "Dinner",
      sender: user,
      receiver: anotherUser,
    });

    // Logout and login as anotherUser to interact with the transaction
    cy.logoutByXstate();
    cy.loginByXstate("heath_block");

    // Navigate to personal or public feed to find the transaction and like/comment
    cy.visit("/");
    cy.getBySelLike("transaction-item").first().as("targetTransaction");

    // Like the transaction
    cy.get("@targetTransaction").find("[data-test*=like-button]").click();

    // Comment on the transaction
    cy.get("@targetTransaction").find("[data-test*=comment-input]").type("Looks good!{enter}");

    // Logout and login back as the original user (tara_parsons) to check new notifications
    cy.logoutByXstate();
    cy.loginByXstate("tara_parsons");

    // Check notifications page for like and comment notifications
    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySel("notifications-list").should("contain", "liked a transaction");
    cy.getBySel("notifications-list").should("contain", "commented on a transaction");
  });
});
