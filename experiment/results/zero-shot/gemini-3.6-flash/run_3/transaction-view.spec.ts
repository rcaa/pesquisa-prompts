describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("navigates to transaction detail page and displays transaction details", () => {
    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByApi(user.username);
      cy.database("find", "transactions", {}).then((transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel("transaction-detail-header")
          .should("be.visible")
          .and("contain", "Transaction Detail");

        cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      });
    });
  });

  it("allows a user to like a transaction", () => {
    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByApi(user.username);
      cy.database("find", "transactions", {}).then((transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-like-count-${transaction.id}`).then(($likeCount) => {
          const initialLikes = parseInt($likeCount.text().trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${transaction.id}`)
            .should("not.be.disabled")
            .click();

          cy.getBySel(`transaction-like-count-${transaction.id}`).should(
            "contain",
            (initialLikes + 1).toString()
          );
          cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
        });
      });
    });
  });

  it("allows a user to comment on a transaction", () => {
    const commentText = "Great transaction!";

    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByApi(user.username);
      cy.database("find", "transactions", {}).then((transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-comment-input-${transaction.id}`).type(`${commentText}{enter}`);

        cy.getBySelLike("comment-list-item").should("contain", commentText);
      });
    });
  });

  it("allows a receiver to accept a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByApi(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-accept-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });

  it("allows a receiver to reject a pending payment request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const transaction = transactions.length > 1 ? transactions[1] : transactions[0];

        cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
          cy.loginByApi(receiver.username);
          cy.visit(`/transaction/${transaction.id}`);

          cy.getBySel(`transaction-reject-request-${transaction.id}`)
            .should("be.visible")
            .click();

          cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
          cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
        });
      }
    );
  });
});
