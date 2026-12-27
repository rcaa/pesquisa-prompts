describe("Transaction View", () => {
  let authenticatedUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      authenticatedUser = user;
      cy.loginByXstate(authenticatedUser.username);
    });
  });

  it("should display transaction detail header and content correctly", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel("transaction-detail-header").should("be.visible").and("contain", "Transaction Detail");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      cy.getBySel(`transaction-like-count-${transaction.id}`).should("be.visible");
      cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.visible");
    });
  });

  it("should allow an authenticated user to like a transaction", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel(`transaction-like-count-${transaction.id}`)
        .invoke("text")
        .then((initialCountText) => {
          const initialCount = parseInt(initialCountText.trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${transaction.id}`).click();

          cy.getBySel(`transaction-like-count-${transaction.id}`).should(
            "contain",
            initialCount + 1
          );
          cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
        });
    });
  });

  it("should allow an authenticated user to comment on a transaction", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      const commentText = "Great transaction! Thanks!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`).type(`${commentText}{enter}`);

      cy.contains(commentText).should("be.visible");
    });
  });

  it("should allow the recipient to accept a pending payment request", () => {
    cy.database("find", "transactions", {
      requestStatus: "pending",
      transactionType: "request",
    }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByXstate(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-accept-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });

  it("should allow the recipient to reject a pending payment request", () => {
    cy.database("find", "transactions", {
      requestStatus: "pending",
      transactionType: "request",
    }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByXstate(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-reject-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });
});
