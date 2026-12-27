import { User, TransactionResponseItem } from "../../../src/models";

describe("Transaction View", () => {
  let user: User;
  let transaction: TransactionResponseItem;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "johndoe" }).then((u: User) => {
      user = u;
    });
    cy.loginByXstate("johndoe");
  });

  it("should display transaction details and allow user interaction", () => {
    // Find a transaction for the user to view
    cy.database("find", "transactions", { senderId: user.id }).then((t: TransactionResponseItem) => {
      transaction = t;
      cy.visit(`/transaction/${transaction.id}`);

      // Assert header and basic info
      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
    });
  });

  it("should allow a user to like a transaction", () => {
    cy.database("find", "transactions", { senderId: user.id }).then((t: TransactionResponseItem) => {
      cy.visit(`/transaction/${t.id}`);
      
      const initialLikes = t.likes ? t.likes.length : 0;
      cy.getBySel(`transaction-like-count-${t.id}`).should("contain", initialLikes);
      
      cy.getBySel(`transaction-like-button-${t.id}`).click();
      
      // Assert UI update
      cy.getBySel(`transaction-like-count-${t.id}`).should("contain", initialLikes + 1);
      cy.getBySel(`transaction-like-button-${t.id}`).should("be.disabled");
    });
  });

  it("should allow a user to comment on a transaction", () => {
    const commentText = "Great job!";
    cy.database("find", "transactions", { senderId: user.id }).then((t: TransactionResponseItem) => {
      cy.visit(`/transaction/${t.id}`);
      
      cy.getBySel(`transaction-comment-input-${t.id}`).type(`${commentText}{enter}`);
      
      // Assert comment appears in list
      cy.getBySelLike("comment-list-item").should("contain", commentText);
    });
  });

  it("should allow a user to accept a payment request", () => {
    // Find a pending request where the current user is the receiver
    cy.database("find", "transactions", { 
      receiverId: user.id, 
      status: "pending" 
    }).then((t: TransactionResponseItem) => {
      cy.visit(`/transaction/${t.id}`);
      
      cy.getBySel(`transaction-accept-request-${t.id}`).click();
      
      // Assert buttons are removed after action
      cy.getBySel(`transaction-accept-request-${t.id}`).should("not.exist");
      cy.getBySel(`transaction-reject-request-${t.id}`).should("not.exist");
    });
  });

  it("should allow a user to reject a payment request", () => {
    cy.database("find", "transactions", { 
      receiverId: user.id, 
      status: "pending" 
    }).then((t: TransactionResponseItem) => {
      cy.visit(`/transaction/${t.id}`);
      
      cy.getBySel(`transaction-reject-request-${t.id}`).click();
      
      // Assert buttons are removed after action
      cy.getBySel(`transaction-accept-request-${t.id}`).should("not.exist");
      cy.getBySel(`transaction-reject-request-${t.id}`).should("not.exist");
    });
  });
});
