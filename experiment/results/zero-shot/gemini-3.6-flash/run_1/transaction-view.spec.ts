describe("Transaction View", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  it("navigates to transaction detail page and displays details", () => {
    cy.database("find", "transactions", { receiverId: currentUser.id }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel("transaction-detail-header").should("contain", "Transaction Detail");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      cy.getBySel(`transaction-like-count-${transaction.id}`).should("be.visible");
      cy.getBySel(`transaction-comment-input-${transaction.id}`).should("be.visible");
    });
  });

  it("likes a transaction and increments like count", () => {
    cy.database("find", "transactions", { receiverId: currentUser.id }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel(`transaction-like-count-${transaction.id}`)
        .invoke("text")
        .then((text) => {
          const initialLikes = parseInt(text.trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${transaction.id}`).click();

          cy.getBySel(`transaction-like-count-${transaction.id}`).should(
            "contain",
            (initialLikes + 1).toString()
          );
          cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
        });
    });
  });

  it("comments on a transaction", () => {
    cy.database("find", "transactions", { receiverId: currentUser.id }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);

      const commentText = "Great transaction! Thanks!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`).type(`${commentText}{enter}`);

      cy.getBySelLike("comment-list-item").contains(commentText).should("be.visible");
    });
  });

  it("accepts a pending payment request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const pendingRequest = transactions.find((t) => t.receiverId === currentUser.id);

        if (pendingRequest) {
          cy.visit(`/transaction/${pendingRequest.id}`);

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`)
            .should("be.visible")
            .click();

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should("not.exist");
          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should("not.exist");
        }
      }
    );
  });

  it("rejects a pending payment request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const userPendingRequests = transactions.filter((t) => t.receiverId === currentUser.id);
        const pendingRequest = userPendingRequests[1] || userPendingRequests[0];

        if (pendingRequest) {
          cy.visit(`/transaction/${pendingRequest.id}`);

          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`)
            .should("be.visible")
            .click();

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should("not.exist");
          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should("not.exist");
        }
      }
    );
  });
});
