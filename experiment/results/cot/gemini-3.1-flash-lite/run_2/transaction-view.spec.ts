describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Kathryn_Koss");
  });

  it("should display transaction details and allow user interaction", () => {
    // Find a transaction to view
    cy.database("find", "transactions", { senderId: "5qYwJ174" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      // Assert details are visible
      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
    });
  });

  it("should allow a user to like a transaction", () => {
    cy.database("find", "transactions", { senderId: "5qYwJ174" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel(`transaction-like-button-${transaction.id}`).click();
      
      // Assert button becomes disabled after liking
      cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
    });
  });

  it("should allow a user to comment on a transaction", () => {
    const commentText = "Great job!";
    cy.database("find", "transactions", { senderId: "5qYwJ174" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel(`transaction-comment-input-${transaction.id}`)
        .type(`${commentText}{enter}`);

      // Assert comment appears in the list
      cy.getBySelLike("comment-list-item").should("contain", commentText);
    });
  });

  it("should allow a user to accept a payment request", () => {
    // Find a pending request transaction
    cy.database("find", "transactions", { status: "pending" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      // Assert action buttons are present
      cy.getBySel(`transaction-accept-request-${transaction.id}`).should("be.visible");
      cy.getBySel(`transaction-reject-request-${transaction.id}`).should("be.visible");

      // Accept the request
      cy.getBySel(`transaction-accept-request-${transaction.id}`).click();

      // Assert buttons are removed after action
      cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
    });
  });

  it("should allow a user to reject a payment request", () => {
    cy.database("find", "transactions", { status: "pending" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      // Reject the request
      cy.getBySel(`transaction-reject-request-${transaction.id}`).click();

      // Assert buttons are removed after action
      cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
    });
  });
});
