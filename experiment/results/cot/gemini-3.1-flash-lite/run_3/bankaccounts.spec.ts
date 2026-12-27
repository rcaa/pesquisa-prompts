describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Kathryn_Koss");
    cy.visit("/bankaccounts");
  });

  it("should display a list of bank accounts", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should show empty state when no bank accounts exist", () => {
    // Seed a user with no bank accounts or delete existing ones
    cy.database("find", "users", { username: "Kathryn_Koss" }).then((user: any) => {
      cy.database("filter", "bankAccounts", { userId: user.id }).then((accounts: any[]) => {
        accounts.forEach((account) => {
          cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
        });
      });
    });
    cy.reload();
    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
  });

  it("should validate bank account form inputs", () => {
    cy.getBySel("bankaccount-new").click();
    cy.getBySel("bankaccount-submit").should("be.disabled");

    cy.getBySel("bankaccount-bankName-input").type("Bank"); // Too short
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").type("123");
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should create a new bank account", () => {
    cy.getBySel("bankaccount-new").click();
    
    cy.getBySel("bankaccount-bankName-input").type("New Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789012");
    
    cy.getBySel("bankaccount-submit").click();
    
    cy.location("pathname").should("equal", "/bankaccounts");
    cy.contains("New Test Bank").should("be.visible");
  });

  it("should delete a bank account", () => {
    // Ensure there is at least one account to delete
    cy.getBySelLike("bankaccount-list-item").first().as("firstAccount");
    cy.get("@firstAccount").find("[data-test=bankaccount-delete]").click();
    
    // Verify the item is marked as deleted or removed
    cy.get("@firstAccount").should("contain", "(Deleted)");
    cy.get("@firstAccount").find("[data-test=bankaccount-delete]").should("not.exist");
  });
});
